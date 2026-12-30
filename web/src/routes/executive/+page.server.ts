import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { administration, loadExecutiveEnergy, loadExecutiveFinance } from '#lib/server/msmApi.js';
import type { StaffAccess } from '#lib/administration.js';
import { clearManagementSession } from '#lib/server/session.js';
import type { DashboardError, EnergyMixPeriod } from '#lib/types.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const PRESETS = ['today', 'mtd', 'ytd'] as const;
type ExecutivePreset = (typeof PRESETS)[number];

const lagosToday = (): string => {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Africa/Lagos',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(new Date());
	const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
	return `${value.year}-${value.month}-${value.day}`;
};

const resolvePreset = (
	preset: ExecutivePreset,
	today: string
): { period: EnergyMixPeriod; range: { from: string; to: string }; label: string } => {
	if (preset === 'today') {
		return { period: 'hourly', range: { from: today, to: today }, label: 'Today' };
	}
	if (preset === 'ytd') {
		return {
			period: 'monthly',
			range: { from: `${today.slice(0, 4)}-01-01`, to: today },
			label: 'Year to Date'
		};
	}
	return {
		period: 'daily',
		range: { from: `${today.slice(0, 7)}-01`, to: today },
		label: 'Month to Date'
	};
};

export const load: PageServerLoad = async ({ cookies, fetch, url, setHeaders }) => {
	setHeaders({ 'Cache-Control': 'private, no-store' });
	const token = cookies.get('msm_session');
	if (!token) redirect(303, '/login');
	const session = await administration<StaffAccess>(fetch,token,'/session');
	if (session.status === 401 || session.status === 403) {
		clearManagementSession(cookies,url.protocol);
		redirect(303,'/login');
	}
	if (!session.data) error(503,'Executive access could not be verified.');
	const access = session.data;
	if (!access.executive) error(403,'The Executive Overview requires Management access.');

	const today = lagosToday();
	const requestedFrom = url.searchParams.get('from') ?? '';
	const requestedTo = url.searchParams.get('to') ?? '';
	const requestedPeriod = url.searchParams.get('period');
	const customRange = DATE_ONLY.test(requestedFrom) && DATE_ONLY.test(requestedTo) && requestedFrom <= requestedTo
		? { from: requestedFrom, to: requestedTo }
		: null;
	const requestedPreset = url.searchParams.get('range');
	const preset: ExecutivePreset | null = customRange
		? null
		: PRESETS.includes(requestedPreset as ExecutivePreset)
			? (requestedPreset as ExecutivePreset)
			: 'mtd';
	const resolved = preset ? resolvePreset(preset, today) : null;
	const period: EnergyMixPeriod = customRange
		? requestedPeriod === 'hourly' || requestedPeriod === 'weekly' || requestedPeriod === 'monthly'
			? requestedPeriod
			: 'daily'
		: resolved?.period ?? 'daily';
	const range = customRange ?? resolved?.range ?? { from: today, to: today };
	const forceRefresh = url.searchParams.get('refresh') === 'true';

	const query = new URLSearchParams({ ...range, period, refresh: String(forceRefresh) });
	const [finance, energy] = await Promise.all([
		loadExecutiveFinance(fetch,token,query),
		access.sites === null ? loadExecutiveEnergy(fetch,token,query) : null
	]);

	if (finance.status === 401 || energy?.status === 401) {
		clearManagementSession(cookies, url.protocol);
		redirect(303, '/login');
	}

	const errors: Array<{ source: string; error: DashboardError }> = [];
	if (finance.error) errors.push({ source: 'Financial figures', error: finance.error });
	if (energy?.error) errors.push({ source: 'Energy figures', error: energy.error });
	for (const source of [...(finance.data?.failures ?? []), ...(energy?.data?.failures ?? [])]) {
		errors.push({ source, error: { code: 'executive_data_unavailable', message: 'This measure is temporarily unavailable.' } });
	}

	return {
		access,
		operations: energy?.data?.operations ?? null,
		energyMix: energy?.data?.energyMix ?? null,
		revenue: energy?.data?.revenue ?? null,
		floorAnalysis: energy?.data?.floorAnalysis ?? null,
		latestAedcBill: finance.data?.suppliers?.latest ?? null,
		finance: finance.data,
		errors,
		preset,
		period,
		range,
		rangeLabel: resolved?.label ?? 'Custom Range',
		customRange,
		today
	};
};
