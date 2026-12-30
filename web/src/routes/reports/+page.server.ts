import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { collectionsQuery } from '#lib/collections.js';
import type { StaffAccess } from '#lib/administration.js';
import {
	administration,
	loadCollections,
	loadEnergyMix,
	loadAedcBills,
	loadFloorAnalysis,
	loadMeterUsageReport,
	loadOperationsOverview,
	loadUsagePerformance,
	loadSteamaIntelligence
} from '#lib/server/msmApi.js';
import { clearManagementSession } from '#lib/server/session.js';
import type { EnergyMixPeriod, MeterReportScope } from '#lib/types.js';

const reportTypes = [
	'meter_usage',
	'data_quality',
	'source_mix',
	'floor_consumption',
	'revenue_valuation',
	'collections_ledger',
	'operational_status',
	'customer_accounts',
	'aedc_supplier_bills',
	'provider_intelligence'
] as const;
type ReportType = (typeof reportTypes)[number];

const scopes: MeterReportScope[] = ['all', 'source', 'bulk', 'customer_load', 'unclassified'];
const periods: EnergyMixPeriod[] = ['hourly', 'daily', 'weekly', 'monthly'];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const reportDate = new Intl.DateTimeFormat('sv-SE', {
	timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit'
});

export const load: PageServerLoad = async ({ cookies, fetch, setHeaders, url }) => {
	setHeaders({ 'Cache-Control': 'private, no-store' });
	const token = cookies.get('msm_session');
	if (!token) redirect(303, '/login');
	const session = await administration<StaffAccess>(fetch,token,'/session');
	const access = session.data;
	const executiveOnly = Boolean(access?.executive && !access.owner);
	const refresh = url.searchParams.get('refresh') === 'true';
	const requestedReport = url.searchParams.get('report');
	const reportType: ReportType = executiveOnly ? 'collections_ledger' : reportTypes.includes(requestedReport as ReportType)
		? (requestedReport as ReportType)
		: 'meter_usage';
	const requestedScope = url.searchParams.get('scope');
	const scope: MeterReportScope = scopes.includes(requestedScope as MeterReportScope)
		? (requestedScope as MeterReportScope)
		: 'customer_load';
	const requestedPeriod = url.searchParams.get('period');
	const period: EnergyMixPeriod = periods.includes(requestedPeriod as EnergyMixPeriod)
		? (requestedPeriod as EnergyMixPeriod)
		: 'monthly';
	const now = new Date();
	const today = reportDate.format(now);
	const defaultFrom = `${today.slice(0, 4)}-01-01`;
	const requestedFrom = url.searchParams.get('from') ?? '';
	const requestedTo = url.searchParams.get('to') ?? '';
	const from = reportType === 'collections_ledger' && url.searchParams.has('from')
		? requestedFrom : datePattern.test(requestedFrom) ? requestedFrom : defaultFrom;
	const to = datePattern.test(requestedTo) ? requestedTo : today;
	const meterIds = Array.from(
		new Set(url.searchParams.getAll('meterId').filter((value) => /^\d{1,32}$/.test(value)))
	).slice(0, 100);

	const range = { from, to };
	const isCollections = reportType === 'collections_ledger';
	const collections = isCollections
		? await loadCollections(fetch, token, collectionsQuery(range, url.searchParams.get('page') ?? undefined)) : null;
	const overviewResult = isCollections || reportType === 'revenue_valuation' ? null : await loadOperationsOverview(fetch, token, refresh);
	if (overviewResult?.status === 401 || collections?.status === 401) {
		clearManagementSession(cookies, url.protocol);
		redirect(303, '/login');
	}

	let meterReport = null;
	let energyMix = null;
	let floorAnalysis = null;
	let revenueAnalysis = null;
	let aedcBills = null;
	let providerIntelligence = null;
	let reportError = collections?.error ?? overviewResult?.error ?? null;

	if (!reportError && (reportType === 'meter_usage' || reportType === 'data_quality')) {
		const result = await loadMeterUsageReport(fetch, token, { scope, meterIds, from, to, forceRefresh: refresh });
		meterReport = result.data;
		reportError = result.error;
	} else if (!reportError && reportType === 'source_mix') {
		const result = await loadEnergyMix(fetch, token, period, refresh, range);
		energyMix = result.data;
		reportError = result.error;
	} else if (!reportError && reportType === 'floor_consumption') {
		const result = await loadFloorAnalysis(fetch, token, period, refresh, range);
		floorAnalysis = result.data;
		reportError = result.error;
	} else if (!reportError && reportType === 'revenue_valuation') {
		const result = await loadUsagePerformance(fetch, token, period, refresh, range);
		revenueAnalysis = result.data;
		reportError = result.error;
		if (result.status === 401) {
			clearManagementSession(cookies, url.protocol);
			redirect(303, '/login');
		}
	} else if (!reportError && reportType === 'aedc_supplier_bills') {
		const result = await loadAedcBills(fetch, token, 100);
		aedcBills = result.data?.bills ?? null;
		reportError = result.error;
	} else if (!reportError && reportType === 'provider_intelligence') {
		const result = await loadSteamaIntelligence(fetch, token, refresh, 30);
		providerIntelligence = result.data;
		reportError = result.error;
	}

	return {
		access,
		executiveOnly,
		overview: overviewResult?.data ?? null,
		collections: collections?.data ?? null,
		meterReport,
		energyMix,
		floorAnalysis,
		revenueAnalysis,
		aedcBills,
		providerIntelligence,
		error: reportError,
		filters: { reportType, scope, period, from, to, meterIds },
		today
	};
};
