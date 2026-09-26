import { serverlessFetch } from '../apps/api/src/adapters/serverless';
// This header is overwritten by Vercel. Do not reuse this adapter on an untrusted proxy.
export default {
  fetch: (request: Request) =>
    serverlessFetch(
      request,
      request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ??
        'unavailable',
      {
        country: request.headers.get('x-vercel-ip-country') ?? undefined,
        region: request.headers.get('x-vercel-ip-country-region') ?? undefined,
      },
    ),
};
