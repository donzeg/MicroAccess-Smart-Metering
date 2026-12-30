import type { EnergyMixHour } from './types.js';

export const lagosToday = (): string => {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit'
	}).formatToParts(new Date());
	const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
	return `${value.year}-${value.month}-${value.day}`;
};

export const formatDateOnly = (value: Date): string => value.toISOString().slice(0, 10);

export const daysBefore = (dateOnly: string, days: number): string => {
	const value = new Date(`${dateOnly}T00:00:00Z`);
	value.setUTCDate(value.getUTCDate() - days);
	return formatDateOnly(value);
};

const lagosTime = new Intl.DateTimeFormat('en-NG', {
	timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export const hourRange = ({ from, to }: Pick<EnergyMixHour, 'from' | 'to'>) =>
	`${lagosTime.format(new Date(from))}–${lagosTime.format(new Date(to))}`;

export const hasHourlyReading = (hour: EnergyMixHour) =>
	hour.solarKwh !== null || hour.gridKwh !== null || hour.generatorKwh !== null;

export const latestRecordedHour = (hourlyProfile: EnergyMixHour[]) =>
	hourlyProfile.findLast(hasHourlyReading) ?? hourlyProfile.at(-1);
