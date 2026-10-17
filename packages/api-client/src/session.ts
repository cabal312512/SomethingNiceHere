import type { SessionView } from '@snh/contracts';
import { ApiError, requestJson } from './http';
let session: Promise<SessionView> | undefined;
async function auth(): Promise<Record<string, string>> {
  session ??= requestJson<SessionView>('session').catch((error: unknown) => {
    session = undefined;
    throw error;
  });
  const current = await session;
  if (current.expiresAt <= Date.now()) {
    session = undefined;
    return auth();
  }
  return { 'X-CSRF-Token': current.csrf };
}
export async function write<T>(
  action: (headers: Record<string, string>) => Promise<T>,
): Promise<T> {
  const headers = await auth();
  const used = session;
  try {
    return await action(headers);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.code === 'SESSION_EXPIRED' || error.code === 'CSRF_DENIED')
    ) {
      // These failures occur before a mutation. Refresh once; never retry a
      // timeout or an ambiguous response that could duplicate a submission.
      if (session === used) session = undefined;
      return action(await auth());
    }
    throw error;
  }
}
export async function identityRead<T>(action: () => Promise<T>): Promise<T> {
  await auth();
  const used = session;
  try {
    return await action();
  } catch (error) {
    if (error instanceof ApiError && error.code === 'SESSION_EXPIRED') {
      if (session === used) session = undefined;
      await auth();
      return action();
    }
    throw error;
  }
}
export function invalidateSession() {
  session = undefined;
}
