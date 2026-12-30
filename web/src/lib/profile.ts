import type { StaffAccess } from './administration.js';

export interface Profile {
  access: StaffAccess;
  name:string;
  theme:string|null;
  landing:string|null;
  range:string;
  sites:string[];
  site:string;
  pages:string[];
  email:string|null;
  pending:string|null;
  emailConfigured:boolean;
  paused:boolean;
  invitationPending:boolean;
  topics: {key:string; label:string; frequencies:string[];
    assigned:null|{frequency:string; time:string; attachment:string; next:number|null};
    schedule:null|{frequency:string; time:string; attachment:string; next:number|null}}[];
  history: {topic:string; status:string; attempts:number; created_at:string; failure:string|null}[];
}

export interface Preview {
  title:string;
  period:string;
  lines:string[];
  charts:{label:string; values:[string,number][]}[];
  href:string;
}

export const labels: Record<string,string> = {
  '/':'Operations command centre','/profile':'My Profile','/administration':'Administration',
  '/communications':'Communications','/executive':'Executive overview','/prepaid-purchases':'Prepaid purchases','/revenue-costs':'Revenue & Cost',
  '/floors':'Floor operations','/meters':'Meter operations','/alerts':'Alerts & notifications',
  '/reports':'Reports & analytics','/energy-mix':'Energy mix','/aedc-bills':'AEDC bills'
};
export function startPage(profile:Profile) {
  const page = profile.landing;
  if (!page) return null;
  if (page==='/administration' && profile.site) return page+'?site='+encodeURIComponent(profile.site);
  if (page==='/energy-mix' || page==='/revenue-costs') return page+'?range='+profile.range;
  if (page==='/executive') return page+'?range='+(profile.range==='ytd' || profile.range==='today' ? profile.range : 'mtd');
  return page;
}
