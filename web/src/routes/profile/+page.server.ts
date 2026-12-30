import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { staffProfile } from '#lib/server/msmApi.js';
import { clearManagementSession, setManagementSession } from '#lib/server/session.js';
import type { Profile, Preview } from '#lib/profile.js';

export const load:PageServerLoad = async ({cookies,fetch,url,setHeaders})=>{
  setHeaders({'Cache-Control':'private, no-store'});
  const token = cookies.get('msm_session');
  if (!token) redirect(303,'/login');
  const result = await staffProfile<Profile>(fetch,token);
  if (result.status===401 || result.status===403) {
    clearManagementSession(cookies,url.protocol);
    redirect(303,'/login');
  }
  if (!result.data) error(503,'Profile settings are temporarily unavailable.');
  return {profile:result.data,tab:url.searchParams.get('tab')};
};

export const actions:Actions = {
  default: async ({cookies,fetch,url,request})=>{
    const token = cookies.get('msm_session');
    if (!token) redirect(303,'/login');
    const fields = Object.fromEntries(await request.formData());
    const subscription = fields.action==='subscribe' || fields.action==='preview';
    if (subscription && !fields.time) fields.time = '07:00';
    if (fields.action==='verify') {
      const code = String(fields.code ?? '').replace(/[\s\u200B-\u200F\u2060\uFEFF-]|[\u2010-\u2015]/g,'');
      if (!/^\d{6}$/.test(code)) return fail(400,{message:'Enter the six digits from your email.',success:false});
      fields.code = code;
    }
    if (fields.action==='security' && fields.password!==fields.confirm) {
      return fail(400,{message:'The new passwords must match.',success:false});
    }
    if (!fields.password) delete fields.password;
    const result = await staffProfile<{message:string;token?:string;preview?:Preview}>(fetch,token,fields);
    if (result.status===401 || result.status===403) {
      clearManagementSession(cookies,url.protocol);
      redirect(303,'/login');
    }
    if (!result.data) return fail(result.status,{message:result.error?.message ?? 'Unable to save settings.',success:false,topic:subscription ? fields.topic : undefined});
    if (result.data.token) setManagementSession(cookies,result.data.token,url.protocol);
    return {message:result.data.message,success:true,preview:result.data.preview,topic:fields.topic};
  }
};
