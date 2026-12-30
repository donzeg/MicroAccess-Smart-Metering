import type { MeterFreshnessBucket } from './types.js';

export const meterFreshnessLabels: Record<MeterFreshnessBucket, string> = {
	online: 'Online now',
	under_24_hours: 'Seen within 24 hours',
	one_to_three_days: 'Offline 1–3 days',
	four_to_seven_days: 'Offline 4–7 days',
	eight_to_fourteen_days: 'Offline 8–14 days',
	over_fourteen_days: 'Offline over 14 days',
	never_online: 'Never online',
	unknown: 'Freshness unknown'
};

export const isMeterFreshness = (value: string | null): value is MeterFreshnessBucket =>
	value !== null && Object.hasOwn(meterFreshnessLabels, value);
