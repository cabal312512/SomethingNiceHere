import { api } from '@snh/api-client';

export async function fetchPocketSnapshot() {
  const [mine, profile, account] = await Promise.all([
    api.mine(),
    api.profile(),
    api.account(),
  ]);
  const captcha = account.account
    ? null
    : await api.captcha('login').catch(() => null);
  if (captcha) {
    const image = new Image();
    image.src = captcha.image;
    await image.decode().catch(() => {});
  }
  return { mine, profile, account, captcha };
}
export type PocketSnapshot = Awaited<ReturnType<typeof fetchPocketSnapshot>>;

let pending: Promise<PocketSnapshot> | undefined;
let started = 0;
export function warmPocket() {
  if (!pending || Date.now() - started > 5000) {
    started = Date.now();
    pending = fetchPocketSnapshot().catch((error) => {
      pending = undefined;
      throw error;
    });
  }
  return pending;
}
export async function takePocketSnapshot() {
  try {
    return await warmPocket();
  } finally {
    pending = undefined;
  }
}

export function invalidatePocketSnapshot() {
  pending = undefined;
  started = 0;
}
