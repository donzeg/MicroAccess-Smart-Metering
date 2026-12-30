import { error } from '@sveltejs/kit';
import { apiBaseUrl } from '#lib/server/msmApi.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ fetch }) => {
  const logo = await fetch(apiBaseUrl() + '/api/v1/customer-portal/logo', { signal: AbortSignal.timeout(3000) });
  if (!logo.ok || logo.headers.get('content-type') !== 'image/png') error(404, 'Logo unavailable');
  return new Response(logo.body, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' }
  });
};
