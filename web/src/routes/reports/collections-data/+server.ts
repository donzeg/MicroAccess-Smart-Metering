import { json } from '@sveltejs/kit';
import { loadCollections } from '#lib/server/msmApi.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, fetch, url }) => {
	const headers = { 'Cache-Control': 'private, no-store' };
	const token = cookies.get('msm_session');
	if (!token) return json({ message: 'Sign in to view collections.' }, { status: 401, headers });
	const query = new URLSearchParams({ mode: url.searchParams.get('mode') === 'export' ? 'export' : 'summary' });
	for (const key of ['from', 'to']) {
		const value = url.searchParams.get(key);
		if (value) query.set(key, value);
	}
	const result = await loadCollections(fetch, token, query);
	return json(result.data ?? { message: result.error?.message }, { status: result.status, headers });
};
