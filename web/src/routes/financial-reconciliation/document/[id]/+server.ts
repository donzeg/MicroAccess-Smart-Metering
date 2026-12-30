import { error, redirect } from '@sveltejs/kit';
import { apiBaseUrl } from '#lib/server/msmApi.js';
import type { RequestHandler } from './$types';

export const GET:RequestHandler=async({params,fetch,cookies})=>{
  const token=cookies.get('msm_session');
  if (!token) redirect(303,'/login');
  const result=await fetch(apiBaseUrl()+'/api/v1/ops/financial/document/'+encodeURIComponent(params.id),{
    headers:{Authorization:'Bearer '+token}
  });
  if (!result.ok) error(result.status,'Document unavailable.');
  return new Response(result.body,{headers:{'Content-Type':result.headers.get('content-type')??'application/octet-stream',
    'Content-Disposition':result.headers.get('content-disposition')??'attachment','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
};
