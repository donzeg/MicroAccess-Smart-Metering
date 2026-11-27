import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadAedcBills, recordAedcBill } from '#lib/server/msmApi.js';
import { clearManagementSession } from '#lib/server/session.js';
import type { AedcBillInput } from '#lib/types.js';

const text = (form: FormData, key: string): string => String(form.get(key) ?? '').trim();
const number = (form: FormData, key: string): number => Number(text(form, key));

export const load: PageServerLoad = async ({ cookies, fetch, url }) => {
	const token = cookies.get('msm_session');
	if (!token) redirect(303, '/login');
	const result = await loadAedcBills(fetch, token);
	if (result.status === 401) {
		clearManagementSession(cookies, url.protocol);
		redirect(303, '/login');
	}
	return { bills: result.data?.bills ?? [], error: result.error };
};

export const actions: Actions = {
	default: async ({ cookies, fetch, request, url }) => {
		const token = cookies.get('msm_session');
		if (!token) redirect(303, '/login');
		const form = await request.formData();
		const dueDate = text(form, 'dueDate');
		const input: AedcBillInput = {
			billNumber: text(form, 'billNumber'),
			accountNumber: text(form, 'accountNumber'),
			meterNumber: text(form, 'meterNumber'),
			billingPeriodStart: text(form, 'billingPeriodStart'),
			billingPeriodEnd: text(form, 'billingPeriodEnd'),
			billingCycle: text(form, 'billingCycle'),
			dueDate: dueDate || null,
			previousActualReadingKwh: number(form, 'previousActualReadingKwh'),
			latestActualReadingKwh: number(form, 'latestActualReadingKwh'),
			multiplier: number(form, 'multiplier'),
			billedUnitsKwh: number(form, 'billedUnitsKwh'),
			tariffNgnPerKwh: number(form, 'tariffNgnPerKwh'),
			vatRatePercent: number(form, 'vatRatePercent'),
			energyChargeNgn: number(form, 'energyChargeNgn'),
			vatAmountNgn: number(form, 'vatAmountNgn'),
			currentBillNgn: number(form, 'currentBillNgn'),
			paymentNgn: number(form, 'paymentNgn'),
			netArrearsNgn: number(form, 'netArrearsNgn'),
			totalAmountDueNgn: number(form, 'totalAmountDueNgn'),
			sourceReference: text(form, 'sourceReference'),
			notes: text(form, 'notes')
		};
		const result = await recordAedcBill(fetch, token, input);
		if (result.status === 401) {
			clearManagementSession(cookies, url.protocol);
			redirect(303, '/login');
		}
		if (!result.ok || !result.data) {
			return fail(result.status >= 400 && result.status <= 599 ? result.status : 500, {
				success: false,
				message: result.error?.message ?? 'The AEDC bill could not be saved.'
			});
		}
		return { success: true, billId: result.data.id, validationStatus: result.data.validation.status };
	}
};
