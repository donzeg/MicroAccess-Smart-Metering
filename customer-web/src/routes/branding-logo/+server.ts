import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET:RequestHandler = async ({fetch}) => {
  const base=(process.env.MSM_API_BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/,'');
  const result=await fetch(base+'/api/v1/customer-portal/logo',{signal:AbortSignal.timeout(5000)}).catch(()=>null);
  if (!result?.ok || !result.body) error(404,'Logo unavailable.');
  return new Response(result.body,{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
};
