import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ cookies, parent, setHeaders }) => {
	setHeaders({ 'Cache-Control': 'private, no-store' });
	if (!cookies.get('msm_session')) redirect(303, '/login');
	const { shellUser } = await parent();
	if (!shellUser) redirect(303, '/login');
	return { wallUser: shellUser.name };
};
