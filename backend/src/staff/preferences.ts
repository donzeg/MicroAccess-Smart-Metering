import { z } from 'zod';
import { can, staffView, type StaffAccess } from '../administration/access.js';
import { dayMs, dayStart, lagosDay } from '../customerPortal/meterViews.js';

export const topics = {
  tamper: ['Meter tampering', 'immediate', 'daily', 'weekly'],
  fault: ['Critical meter faults', 'immediate', 'daily', 'weekly'],
  offline: ['Meters never online', 'immediate', 'daily', 'weekly'],
  invalid: ['Invalid provider payments', 'immediate', 'daily', 'weekly'],
  digest: ['Active alerts digest', 'daily', 'weekly'],
  revenue: ['Revenue & Cost', 'daily', 'weekly'],
  energy: ['Energy performance', 'daily', 'weekly'],
  health: ['Meter health', 'daily'],
  collections: ['Collections & credit', 'daily', 'weekly'],
  floors: ['Floor and customer usage', 'weekly'],
  executive: ['Executive summary', 'weekly'],
  bills: ['AEDC bills', 'monthly', 'recorded']
} as const;
export type Topic = keyof typeof topics;
export const topicKeys = Object.keys(topics) as Topic[];
export const subscription = z.object({
  topic: z.enum(topicKeys),
  frequency: z.enum(['off','immediate','daily','weekly','monthly','recorded']),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  attachment: z.enum(['none','pdf','excel','both'])
});
export type Schedule = z.infer<typeof subscription> & { next: number | null; since: number };
export type Subscriptions = Partial<Record<Topic, Schedule>>;
export interface Profile {
  identity: string;
  email: string | null;
  paused: boolean;
  revision: string;
  preferred_site: string | null;
  subscriptions: Subscriptions;
  assigned: Subscriptions;
  incidents: Record<string, Incident>;
}
export interface Incident {
  topic: Topic;
  site: string;
  label: string;
  details: string;
  severity: string;
  href: string;
}
export const identityFor = (role: string, actor: string) => role + ':' + actor;

export function availableTopics(access: StaffAccess) {
  const estate = access.owner && access.sites === null;
  return topicKeys.filter(topic => {
    if (topic === 'digest') return can(access,'operator','management','support','payments','approver','admin');
    if (topic === 'collections') return can(access,'payments','approver','management');
    if (topic === 'revenue') return can(access,'revenue_reports') && access.sites===null;
    if (topic === 'executive') return can(access,'management') && access.sites === null;
    if (['health','tamper','fault','offline'].includes(topic)) return can(access,'operator','management');
    return estate;
  });
}

export function landingPages(access: StaffAccess) {
  const view = staffView(access);
  return [
    ...(access.owner && !access.sites ? ['/','/revenue-costs','/energy-mix','/alerts','/floors','/meters','/reports','/aedc-bills'] : []),
    ...(view.revenueReports && !access.owner ? ['/revenue-costs'] : []),
    ...(view.executive ? ['/executive'] : []),
    ...(view.administrators ? ['/administration'] : []),
    ...(view.support || view.buildings || view.executive ? ['/communications'] : []),
    ...(view.finance || view.buildings || view.support ? ['/prepaid-purchases'] : []),
    '/profile'
  ];
}

export function effectiveSubscriptions(profile: Profile): Subscriptions {
  return { ...(profile.paused ? {} : profile.subscriptions), ...profile.assigned };
}

export function nextSend(now: number, frequency: string, time: string) {
  if (!['daily','weekly','monthly'].includes(frequency)) return null;
  const day = lagosDay(now);
  const today = dayStart(day);
  const [hour, minute] = time.split(':').map(Number);
  const offset = (hour * 60 + minute) * 60_000;
  let start = today;
  if (frequency === 'weekly') start += ((8 - new Date(day).getUTCDay()) % 7) * dayMs;
  if (frequency === 'monthly') start = dayStart(day.slice(0,7) + '-01');
  if (start + offset <= now) {
    if (frequency === 'monthly') {
      const month = new Date(day);
      month.setUTCMonth(month.getUTCMonth() + 1, 1);
      start = dayStart(month.toISOString().slice(0,10));
    } else start += (frequency === 'daily' ? 1 : 7) * dayMs;
  }
  return start + offset;
}

export function reportWindow(at: number, frequency: string) {
  const end = dayStart(lagosDay(at));
  const to = lagosDay(end - dayMs);
  const from = frequency === 'monthly' ? to.slice(0,7) + '-01'
    : lagosDay(end - (frequency === 'weekly' ? 7 : 1) * dayMs);
  return { from, to };
}

export function allowedSites(profile: Profile, access: StaffAccess) {
  if (!profile.preferred_site) return access.sites;
  return !access.sites || access.sites.includes(profile.preferred_site) ? [profile.preferred_site] : [];
}
