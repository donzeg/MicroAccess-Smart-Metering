import { fail } from '@sveltejs/kit';
import { apiBaseUrl } from '#lib/server/msmApi.js';
import type { Actions } from './$types';

export const actions: Actions = {
  default: async ({ request,fetch })=>{
    const token=String((await request.formData()).get('token') ?? '');
    if (!/^[a-f0-9]{64}$/.test(token)) return fail(400,{message:'Invalid confirmation link.'});
    const result=await fetch(apiBaseUrl()+'/api/v1/staff/confirm-email',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})
    }).catch(()=>null);
    if (!result) return fail(503,{message:'Confirmation is temporarily unavailable. Try again.'});
    const body=await result.json();
    if (!result.ok) return fail(result.status,{message:body.message});
    return {success:true,message:body.message};
  }
};
