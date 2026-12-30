import { defaultBrand } from '#lib/product/identity.js';
import { apiBaseUrl, staffProfile } from '#lib/server/msmApi.js';
import type { Profile } from '#lib/profile.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({cookies,fetch,url}) => {
	const token = cookies.get('msm_session');
	const branding = await fetch(apiBaseUrl() + '/api/v1/customer-portal/branding', {
		signal: AbortSignal.timeout(3000)
	}).then(async response => {
		if (!response.ok) return defaultBrand;
		const data = await response.json();
		return typeof data.name === 'string' && data.name.trim()
			? { name: data.name, customLogo: data.customLogo === true }
			: defaultBrand;
	}).catch(() => defaultBrand);
	if (!token || ['/login','/verify-staff-email','/buy-credit'].includes(url.pathname)) return {shellUser:null,branding};

	const {data} = await staffProfile<Profile>(fetch,token);
	if (!data) return {shellUser:null,branding};
	return {
		branding,
		shellUser: {
			name:data.name,
			access:data.access,
			site:data.access.sites?.length === 1 ? data.access.sites[0]
				: data.access.sites ? 'Assigned sites' : 'Na-Aka Hub'
		}
	};
};
