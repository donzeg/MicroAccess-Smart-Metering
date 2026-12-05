import { error,redirect } from '@sveltejs/kit';
import { administration } from '#lib/server/msmApi.js';
import { summaryLabels,type AdminWorkspace } from '#lib/administration.js';
import type { RequestHandler } from './$types';

export const GET:RequestHandler = async ({ cookies,fetch,url }) => {
  const token=cookies.get('msm_session');
  if (!token) redirect(303,'/login');
  const params=new URLSearchParams({view:'overview'});
  for (const key of ['site','from','to']) {
    const value=url.searchParams.get(key);
    if (value) params.set(key,value);
  }
  const result=await administration<AdminWorkspace>(fetch,token,'/workspace?'+params);
  if (!result.data?.summary) error(result.status>=400?result.status:503,result.error?.message ?? 'Summary unavailable.');
  const report=result.data;
  const money=new Set(['payments','credits','refunds','reversals','receipts_expected','credit_gap','bank_deposits']);
  const lines=['Metric,Value,Unit','Start date,'+report.from+',WAT','End date,'+report.to+',WAT'];
  for (const [key,label] of Object.entries(summaryLabels)) {
    const amount=report.summary?.[key as keyof typeof summaryLabels];
    lines.push([label,amount==null?'':money.has(key)?(Number(amount)/100).toFixed(2):String(amount),money.has(key)?'NGN':'Count'].join(','));
  }
  return new Response(lines.join('\r\n')+'\r\n',{headers:{'Content-Type':'text/csv; charset=utf-8','Cache-Control':'private, no-store',
    'Content-Disposition':'attachment; filename="msm-management-'+report.from+'-'+report.to+'.csv"'}});
};
