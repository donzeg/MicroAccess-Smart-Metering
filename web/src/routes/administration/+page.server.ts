import { fail,redirect } from '@sveltejs/kit';
import { administration } from '#lib/server/msmApi.js';
import { clearManagementSession } from '#lib/server/session.js';
import { purchaseAccess,type AdminWorkspace,type StaffAccess } from '#lib/administration.js';
import type { Actions,PageServerLoad } from './$types';

export const load:PageServerLoad = async ({cookies,fetch,url,setHeaders}) => {
  setHeaders({'Cache-Control':'private, no-store'});
  const token=cookies.get('msm_session');
  if (!token) redirect(303,'/login');
  const query=new URLSearchParams();
  for (const key of ['view','site','from','to']) {
    const input=url.searchParams.get(key);
    if (input) query.set(key,input);
  }
  const workspace=await administration<AdminWorkspace>(fetch,token,'/workspace?'+query);
  if ([401,403].includes(workspace.status)) {
    const session=await administration<StaffAccess>(fetch,token,'/session');
    if (!session.data) {
      clearManagementSession(cookies,url.protocol);
      redirect(303,'/login');
    }
    if (session.data.administrators && query.size) redirect(303,'/administration');
    if (purchaseAccess(session.data)) redirect(303,'/prepaid-purchases');
    return {workspace:null,message:'Your role has no Administration access.'};
  }
  return {workspace:workspace.data,message:workspace.error?.message};
};

function kobo(value:string) {
  return /^\d{1,8}(\.\d{1,2})?$/.test(value) ? Math.round(Number(value)*100) : null;
}
export const actions:Actions = {
  save:async ({cookies,fetch,request,url})=>{
    const token=cookies.get('msm_session');
    if (!token) redirect(303,'/login');
    const fields=await request.formData();
    const field=(key:string)=>String(fields.get(key)??'').trim();
    const list=(key:string)=>fields.getAll(key).map(String);
    const action=field('type');
    let route=action;
    let body:object;
    switch (action) {
      case 'staff':
        body={username:field('username'),roles:list('roles'),sites:fields.has('allSites')?null:list('sites'),
          active:fields.has('active'),password:String(fields.get('password')??'')};
        break;
      case 'sites':
        body={site:field('site'),displayName:field('displayName'),floors:field('floors').split('\n').map(x=>x.trim()).filter(Boolean)};
        break;
      case 'customer-access':
        body={email:field('email'),action:field('accessAction'),reason:field('reason')};
        break;
      case 'branding': {
        const logo=fields.get('logo');
        if (logo instanceof File && logo.size>175_000) return fail(400,{message:'Upload a PNG logo of 175 KB or less.'});
        body={name:field('name'),address:field('address'),reason:field('reason'),
          logo:logo instanceof File && logo.size ? Buffer.from(await logo.arrayBuffer()).toString('base64') : undefined};
        break;
      }
      case 'collection':
        route='proposals';
        body={kind:action,reason:field('reason'),value:{bankName:field('bankName'),accountName:field('accountName'),accountNumber:field('accountNumber')}};
        break;
      case 'policy':
        route='proposals';
        body={kind:action,reason:field('reason'),value:{secondApprovalKobo:kobo(field('secondApproval')),minimumKobo:kobo(field('minimum')),
          maximumKobo:kobo(field('maximum')),manualEnabled:fields.has('manualEnabled'),gatewayEnabled:fields.has('gatewayEnabled')}};
        break;
      case 'tariff':
        route='proposals';
        body={kind:action,reason:field('reason'),value:{site:field('site'),tariffKobo:kobo(field('tariff')),effectiveAt:field('effectiveAt')+':00+01:00'}};
        break;
      case 'sender':
        route='proposals';
        body={kind:action,reason:field('reason'),value:{from:field('from')}};
        break;
      case 'decide':
        body={id:field('id'),decision:field('decision'),note:field('note')};
        break;
      default: return fail(400,{message:'Choose a valid administration action.'});
    }
    const result=await administration(fetch,token,'/'+route,body);
    if (result.status===401) {
      clearManagementSession(cookies,url.protocol);
      redirect(303,'/login');
    }
    if (!result.ok) return fail(result.status,{message:result.error?.message});
    return {saved:route==='proposals' ? 'Change submitted for independent approval.' : 'Saved.'};
  }
};
