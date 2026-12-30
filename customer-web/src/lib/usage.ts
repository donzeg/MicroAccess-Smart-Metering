export const periods = {
  '7d': { label: '7 days', group: 'day', count: 7 },
  '4w': { label: '4 weeks', group: 'week', count: 4 },
  '1m': { label: '1 month', group: 'day', count: 1 },
  '3m': { label: '3 months', group: 'month', count: 3 },
  '6m': { label: '6 months', group: 'month', count: 6 },
  '12m': { label: '12 months', group: 'month', count: 12 }
} as const;
export type Period = keyof typeof periods;
const day = 86400000;
const iso = (time: number) => new Date(time).toISOString().slice(0,10);
const start = (date: string) => Date.parse(date + 'T00:00:00Z');

export function usageWindow(key: string | null, end: string | null, now = Date.now()) {
  const period: Period = key && Object.hasOwn(periods,key) ? key as Period : '7d';
  const {group, count} = periods[period];
  const today = iso(now + 3600000);
  const validEnd = end && /^\d{4}-\d{2}-\d{2}$/.test(end) && Number.isFinite(start(end))
    && iso(start(end)) === end && end <= today && end >= '2000-01-01';
  const to = validEnd ? end : today;
  const last = new Date(start(to));
  const monday = last.getTime() - ((last.getUTCDay()+6)%7)*day;
  const first = period === '7d' ? last.getTime() - 6*day
    : period === '4w' ? monday - 21*day
    : Date.UTC(last.getUTCFullYear(),last.getUTCMonth()-count+1,1);
  const following = period === '7d' ? last.getTime() + 7*day
    : period === '4w' ? monday + 27*day
    : Date.UTC(last.getUTCFullYear(),last.getUTCMonth()+count+1,0);
  return { period, group, from: iso(first), to, previous: iso(first-day),
    next: to === today ? null : [iso(following),today].sort()[0] };
}
export type UsageWindow = ReturnType<typeof usageWindow>;

const label = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const month = new Intl.DateTimeFormat('en-GB',{month:'short',timeZone:'UTC'});
export const periodLabel = (value:string) => value.length === 7 ? month.format(start(value+'-01')) : label.format(start(value));
export const fullDate = (date:string) => new Date(start(date)).toLocaleDateString('en-GB',{
  day:'numeric',month:'short',year:'numeric',timeZone:'UTC'
});
