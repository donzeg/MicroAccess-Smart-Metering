import { fail,redirect } from '@sveltejs/kit';
import { financial } from '#lib/server/msmApi.js';
import { amount,upload } from '#lib/server/financial.js';
import { period,today,type Report } from '#lib/financial.js';
import type { Actions,PageServerLoad } from './$types';

export const load:PageServerLoad=async({cookies,fetch,url,setHeaders})=>{
  const token=cookies.get('msm_session');
  if (!token) redirect(303,'/login');
  setHeaders({'Cache-Control':'private, no-store'});
  const defaults=period(today(),false);
  const from=url.searchParams.get('from')||defaults.from;
  const to=url.searchParams.get('to')||defaults.to;
  const query=new URLSearchParams({from,to});
  const result=await financial<Report>(fetch,token,'?'+query);
  if (result.status===401) redirect(303,'/login');
  return {report:result.data,error:result.error,from,to,query:query.toString(),today:today()};
};

export const actions:Actions={
  default:async({cookies,request,fetch})=>{
    const token=cookies.get('msm_session');
    if (!token) redirect(303,'/login');
    const fields=await request.formData();
    const value=(name:string)=>String(fields.get(name)??'').trim();
    const kind=value('kind');
    const input:Record<string,unknown>={kind};
    for (const key of ['from','to','date','reference','payment','debit','deposit','reason','period','direction','bank']) {
      if (fields.has(key)) input[key]=value(key);
    }
    if (kind==='payment') {
      const allocations=Array.from(fields.entries()).filter(([key,v])=>key.startsWith('bill-') && v!=='')
        .map(([key,v])=>({bill:key.slice(5),amount:amount(v)}));
      if (!allocations.length || allocations.some(a=>!a.amount)) return fail(400,{message:'Enter a positive amount against each bill you paid.'});
      input.allocations=allocations;
      const proof=await upload<{id:string}>(fetch,token,fields.get('proof'),false);
      if (!('id' in proof)) return proof;
      input.proof=proof.id;
    }
    if (kind==='payout') {
      input.orders=fields.getAll('order');
      input.fee=amount(fields.get('fee'));
    }
    const result=await financial<{saved:boolean}>(fetch,token,'',input);
    if (result.status===401) redirect(303,'/login');
    if (!result.data) return fail(result.status,{message:result.error?.message ?? 'Unable to save the change.'});
    return {success:kind==='payment'?'Payment recorded. Match it to a bank debit to confirm it.':'Reconciliation updated.'};
  }
};
