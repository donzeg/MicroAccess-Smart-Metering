import type { SteamaCustomerDetail, SteamaMeterHistory } from '../types/steamaOperations.js';
import type { CustomerMeter } from './orders.js';

export const dayMs = 86_400_000;
export const lagosOffset = 3_600_000;
export const lagosDay = (date: number) => new Date(date + lagosOffset).toISOString().slice(0, 10);
export const dayStart = (date: string) => Date.parse(date + 'T00:00:00+01:00');

export function assignedMeter(account: SteamaCustomerDetail, meter: CustomerMeter) {
  return account.providerId === meter.provider_customer_id && account.assignedMeterNumber === meter.meter_number
    ? account.meters.find((entry) => entry.meterNumber === meter.meter_number && entry.providerId)
    : undefined;
}

export function usageWithin(history: SteamaMeterHistory, meter: CustomerMeter, from: number, to: number, group: 'day' | 'week' | 'month') {
  const buckets = new Map<string, { kwh: number | null; readings: number; gaps: number;
    start: number; end: number; firstReading: number; lastReading: number }>();
  const gapMs = 3_600_000;
  const first = Math.max(from, meter.occupancy_from.getTime());
  const last = Math.min(to, meter.occupancy_to?.getTime() ?? Date.now());
  const bucketKey = (time: number) => {
    if (group === 'month') return lagosDay(time).slice(0, 7);
    if (group === 'week') {
      const weekday = new Date(time + lagosOffset).getUTCDay();
      return lagosDay(time - ((weekday + 6) % 7) * dayMs);
    }
    return lagosDay(time);
  };
  for (let day = dayStart(lagosDay(first)); day < last; day += dayMs) {
    const key = bucketKey(day);
    const end = Math.min(last,day + dayMs);
    const bucket = buckets.get(key);
    if (bucket) bucket.end = end;
    else buckets.set(key, { kwh: null, readings: 0, gaps: 0, start: Math.max(first,day), end,
      firstReading: Infinity, lastReading: -Infinity });
  }
  const readings = [...history.readings].sort((a,b) => a.timestamp.localeCompare(b.timestamp));
  let previous = Number.NaN;
  for (const point of readings) {
    const time = Date.parse(point.timestamp);
    if (time < first || time >= last || point.meterNumber !== meter.meter_number ||
        (point.customerId && point.customerId !== meter.provider_customer_id)) continue;
    const bucket = buckets.get(bucketKey(time));
    if (!bucket) continue;
    bucket.readings++;
    bucket.firstReading = Math.min(bucket.firstReading,time);
    bucket.lastReading = time;
    // An interval that straddles the start of the tenancy or a reading gap does not belong in the usage total.
    if (point.anomalous || point.usageKwh === null || !Number.isFinite(point.usageKwh) ||
        !Number.isFinite(previous) || time - previous > gapMs) {
      bucket.gaps++;
    } else {
      bucket.kwh = (bucket.kwh ?? 0) + point.usageKwh;
    }
    previous = time;
  }
  return [...buckets].map(([period, bucket]) => ({
    period, kwh: bucket.kwh === null ? null : Math.round(bucket.kwh * 1000) / 1000,
    readings: bucket.readings, partial: bucket.gaps > 0 || bucket.firstReading - bucket.start > gapMs || bucket.end - bucket.lastReading > gapMs
  }));
}

export function csv(rows: Array<Array<string | number | null>>) {
  return rows.map(row => row.map(value => {
    // Spreadsheet apps also parse formula prefixes in quoted cells.
    const cell = typeof value === 'string' && /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : String(value ?? '');
    return '"' + cell.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n') + '\r\n';
}
