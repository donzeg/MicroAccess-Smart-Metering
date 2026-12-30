import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { upload, amount } from '#lib/server/financial.js';
import type { InvoiceDraft, Register } from '#lib/financial.js';
import { financial, loadAedcBills, recordAedcBill } from '#lib/server/msmApi.js';
import { clearManagementSession } from '#lib/server/session.js';
import type { AedcBillInput } from '#lib/types.js';

const text = (form: FormData, key: string): string => String(form.get(key) ?? '').trim();
const number = (form: FormData, key: string): number => text(form,key) ? Number(text(form, key)) : NaN;

export const load: PageServerLoad = async ({ cookies, fetch, url }) => {
	const token = cookies.get('msm_session');
	if (!token) redirect(303, '/login');
	const bill = url.searchParams.get('bill');
	const [result,register] = await Promise.all([loadAedcBills(fetch, token,120,bill || undefined),financial<Register>(fetch,token,'/register')]);
	if (result.status === 401) {
		clearManagementSession(cookies, url.protocol);
		redirect(303, '/login');
	}
	return { selectedBill:bill, bills: result.data?.bills ?? [], error: result.error, register:register.data };
};

export const actions: Actions = {
	default: async ({ cookies, fetch, request, url }) => {
		const token = cookies.get('msm_session');
		if (!token) redirect(303, '/login');
		const form = await request.formData();
		if (form.has('upload')) {
			const result=await upload<InvoiceDraft>(fetch,token,form.get('file'),true);
			if (!('id' in result)) return result;
			return {draft:result};
		}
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
		const history=Array.from({length:12},(_,i)=>({
			kind:i<6?'bill':'payment',date:text(form,'history-date-'+i),amountKobo:amount(form.get('history-amount-'+i))
		})).filter(row=>row.date || row.amountKobo!==null);
		const documentId=text(form,'documentId')||undefined;
		const correction = text(form,'correctionId') ? {
			id:text(form,'correctionId'),updatedAt:text(form,'updatedAt'),reason:text(form,'reason')
		} : undefined;
		const result = await recordAedcBill(fetch, token, {...input,documentId,history,correction});
		if (result.status === 401) {
			clearManagementSession(cookies, url.protocol);
			redirect(303, '/login');
		}
		if (!result.ok || !result.data) {
			return fail(result.status >= 400 && result.status <= 599 ? result.status : 500, {
				success: false,
				draft: {id:documentId??'',bill:input,complete:false,history},correction,
				message: result.error?.message ?? 'The AEDC bill could not be saved.'
			});
		}
		return { success: true, corrected:Boolean(correction), billId: result.data.id, validationStatus: result.data.validation.status };
	}
};
