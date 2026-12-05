import { error, redirect } from '@sveltejs/kit';
import { apiBaseUrl } from '#lib/server/msmApi.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies,fetch,params }) => {
  const token = cookies.get('msm_session');
  if (!token) redirect(303,'/login');
  if (![params.caseId,params.fileId].every(id => /^[a-f\d-]{36}$/.test(id))) error(404,'Attachment unavailable.');
  const response = await fetch(apiBaseUrl() + '/api/v1/ops/customer-portal/cases/' + params.caseId + '/files/' + params.fileId,
    { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) error(response.status,'Attachment unavailable.');
  return new Response(response.body,{ headers: {
    'Content-Type': 'application/octet-stream', 'Cache-Control': 'private,no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': response.headers.get('content-disposition') ?? 'attachment'
  }});
};
