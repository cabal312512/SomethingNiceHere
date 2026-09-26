import { serverlessFetch } from '../../apps/api/src/adapters/serverless';
export default (
  request: Request,
  context: {
    ip: string;
    geo?: { country?: { code?: string }; subdivision?: { name?: string } };
  },
) =>
  serverlessFetch(request, context.ip, {
    country: context.geo?.country?.code,
    region: context.geo?.subdivision?.name,
  });
export const config = { path: '/api/*' };
