import { error, redirect } from '@sveltejs/kit';
import { daysBefore, lagosToday } from '#lib/energyWindow.js';
import { loadEnergyMix, loadOperationsOverview } from '#lib/server/msmApi.js';
import { clearManagementSession } from '#lib/server/session.js';
import { defaultLayout, isWallView } from '#lib/videoWall.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, fetch, params, url, depends }) => {
	const token = cookies.get('msm_session');
	if (!token) redirect(303, '/login');
	const screen = Number(params.screen);
	const view = url.searchParams.get('view') ?? defaultLayout[screen - 1];
	if (!Number.isInteger(screen) || screen < 1 || screen > defaultLayout.length || !isWallView(view)) {
		error(404, 'Display not found');
	}

	depends('msm:wall');
	const operations = view === 'overview' || view === 'exceptions';
	const today = lagosToday();
	const range = { from: view === 'trends' ? daysBefore(today, 6) : today, to: today };
	const result = operations
		? await loadOperationsOverview(fetch, token, false)
		: await loadEnergyMix(fetch, token, view === 'trends' ? 'daily' : 'hourly', false, range);

	if (result.status === 401) {
		clearManagementSession(cookies, url.protocol);
		redirect(303, '/login');
	}
	if (result.status === 403) error(403, 'Access to this display is restricted.');

	// Send only the aggregate figures needed by the wall, excluding customer records.
	const overview = result.data && 'freshnessDistribution' in result.data ? result.data : null;
	const energy = result.data && 'sourceTopology' in result.data ? result.data : null;
	return {
		screen, view,
		overview: overview ? {
			dataSource: overview.dataSource,
			summary: overview.summary,
			freshness: overview.freshnessDistribution,
			exceptions: overview.exceptions
		} : null,
		energy: energy ? {
			dataSource: energy.dataSource,
			period: energy.period,
			sourceTopology: energy.sourceTopology,
			summary: energy.summary,
			buckets: view === 'trends' ? energy.buckets : [],
			hourlyProfile: energy.hourlyProfile
		} : null,
		error: result.error?.message ?? null
	};
};
