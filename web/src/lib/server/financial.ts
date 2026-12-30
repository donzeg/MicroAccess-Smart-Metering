import { fail,redirect } from '@sveltejs/kit';
import { financial } from './msmApi.js';

export async function upload<T>(fetcher:typeof fetch,token:string,file:FormDataEntryValue|null,invoice:boolean) {
  if (!(file instanceof File) || !file.size || file.size>5*1024*1024) return fail(400,{message:'Choose a PDF, JPEG or PNG up to 5 MB.'});
  const result=await financial<T>(fetcher,token,'/upload',{
    name:file.name,mime:file.type,data:Buffer.from(await file.arrayBuffer()).toString('base64'),invoice
  });
  if (result.status===401) redirect(303,'/login');
  return result.data ?? fail(result.status,{message:result.error?.message ?? 'Upload failed.'});
}

export function amount(value:FormDataEntryValue|null) {
  const text=String(value??'').trim();
  return /^\d{1,10}(\.\d{1,2})?$/.test(text) ? Math.round(Number(text)*100) : null;
}
