import { error,redirect } from '@sveltejs/kit';
import { apiBaseUrl } from '#lib/server/msmApi.js';
import type { RequestHandler } from './$types';

export const GET:RequestHandler=async({url,fetch,cookies})=>{
  const token=cookies.get('msm_session');
  if (!token) redirect(303,'/login');
  const query=new URLSearchParams({from:url.searchParams.get('from')??'',to:url.searchParams.get('to')??'',format:'csv'});
  const result=await fetch(apiBaseUrl()+'/api/v1/ops/financial?'+query,{headers:{Authorization:'Bearer '+token}});
  if (!result.ok) error(result.status,'Unable to export this reconciliation.');
  return new Response(result.body,{headers:{'Content-Type':'text/csv; charset=utf-8','Cache-Control':'private, no-store',
    'Content-Disposition':'attachment; filename="financial-reconciliation.csv"'}});
};
