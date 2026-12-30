import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { loadSteamaIntelligence } from '#lib/server/msmApi.js';
import { clearManagementSession } from '#lib/server/session.js';

export const load: PageServerLoad = async ({ cookies, fetch, url }) => {
	const token = cookies.get('msm_session');
	if (!token) redirect(303, '/login');
	const requestedDays = Number(url.searchParams.get('days') ?? 30);
	const days = Number.isInteger(requestedDays) && requestedDays >= 1 && requestedDays <= 366 ? requestedDays : 30;
	const result = await loadSteamaIntelligence(fetch, token, url.searchParams.get('refresh') === 'true', days);
	if (result.status === 401) {
		clearManagementSession(cookies, url.protocol);
		redirect(303, '/login');
	}
	return { snapshot: result.data, error: result.error, days, payment:url.searchParams.get('payment') };
};
