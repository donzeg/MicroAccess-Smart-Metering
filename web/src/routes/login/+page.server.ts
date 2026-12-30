import { administration } from '#lib/server/msmApi.js';
import { purchaseAccess,type StaffAccess } from '#lib/administration.js';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { startPage, type Profile } from '#lib/profile.js';
import { managementLogin, staffProfile } from '#lib/server/msmApi.js';
import { setManagementSession } from '#lib/server/session.js';

export const load: PageServerLoad = async ({ cookies,fetch }) => {
	const token = cookies.get('msm_session');
	if (token) {
		const {data} = await administration<StaffAccess>(fetch,token,'/session');
		redirect(303,data?.executive && !data.owner ? '/executive' : '/');
	}
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, fetch, url }) => {
		const data = await request.formData();
		const username = String(data.get('username') ?? '').trim();
		const password = String(data.get('password') ?? '');

		if (!username || !password) {
			return fail(400, { message: 'Enter both your username and password.', username });
		}

		let result = await managementLogin(fetch, username, password);
    const staff = result.status === 401;
    if (staff) result = await managementLogin(fetch,username,password,true);
		if (!result.ok || !result.data) {
			return fail(result.status, { message: result.error?.message ?? 'Sign-in could not be completed.', username });
		}

		setManagementSession(cookies, result.data.token, url.protocol);
    const profile = (await staffProfile<Profile>(fetch,result.data.token)).data;
    if (profile?.theme) cookies.set('msm_theme',profile.theme,{path:'/',httpOnly:false,sameSite:'strict',secure:url.protocol==='https:'});
    else cookies.delete('msm_theme',{path:'/'});
    const destination = profile && startPage(profile);
    if (destination) redirect(303,destination);
    if (staff) {
      const session=await administration<StaffAccess>(fetch,result.data.token,'/session');
      const access=session.data;
      if (access?.support && !access.owner && !access.finance && !access.buildings && !access.executive) redirect(303,'/communications');
      if (access?.executive && !access.owner) redirect(303,'/executive');
      if (access?.revenueReports && !access.owner && !access.administrators) redirect(303,'/revenue-costs');
      redirect(303,access && purchaseAccess(access) && !access.roles.some(role=>['owner','admin','management','audit','approver'].includes(role))
        ? '/prepaid-purchases' : '/administration');
    }
    redirect(303,'/');
	}
};
