import { json } from '@sveltejs/kit';
import { loadSourcePower } from '#lib/server/msmApi.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, fetch, setHeaders }) => {
  setHeaders({ 'Cache-Control': 'private, no-store' });
  const token = cookies.get('msm_session');
  if (!token) return json({ message: 'Sign in to view power readings.' }, { status: 401 });
  const result = await loadSourcePower(fetch, token);
  return json(result.data ?? { message: result.error?.message }, { status: result.status });
};
