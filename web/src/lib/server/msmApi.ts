import type { CollectionsLedger } from '#lib/collections.js';
import type { ExecutiveEnergy, ExecutiveFinance } from '#lib/executive.js';
import type {
	CustomerDetail,
	AedcBill,
	AedcBillInput,
	DashboardError,
	EnergyMix,
	EnergyMixPeriod,
	FloorAnalysis,
	FloorPositionTenancyTimeline,
	MeterHistory,
	MeterReportScope,
	MeterSummary,
	MeterUsageReport,
	OperationsOverview,
	SourceIntervals,
	SourcePower,
	SteamaIntelligenceSnapshot,
	UsagePerformance
} from '#lib/types.js';

export const apiBaseUrl = (): string => (process.env.MSM_API_BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');

interface ApiResult<T> {
	ok: boolean;
	status: number;
	data: T | null;
	error: DashboardError | null;
}

const safeJson = async (response: Response): Promise<Record<string, unknown>> => {
	try {
		const payload = (await response.json()) as unknown;
		return typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
	} catch {
		return {};
	}
};

export const managementLogin = async (
	fetcher: typeof fetch,
	username: string,
	password: string,
	portalStaff = false
): Promise<ApiResult<{ token: string; tokenType: string }>> => {
	let response: Response;
	try {
		response = await fetcher(apiBaseUrl() + (portalStaff ? '/api/v1/ops/customer-portal/login' : '/api/v1/auth/login'), {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
			body: JSON.stringify({ username, password, role: 'management' })
		});
	} catch {
		return {
			ok: false,
			status: 503,
			data: null,
			error: { code: 'backend_unavailable', message: 'The MSM service is not available yet.' }
		};
	}

	const payload = await safeJson(response);
	if (!response.ok || typeof payload.token !== 'string') {
		return {
			ok: false,
			status: response.status,
			data: null,
			error: {
				code: response.status === 401 ? 'invalid_credentials' : 'login_failed',
				message: response.status === 401 ? 'The username or password is incorrect.' : 'Sign-in could not be completed.'
			}
		};
	}

	return {
		ok: true,
		status: response.status,
		data: { token: payload.token, tokenType: typeof payload.tokenType === 'string' ? payload.tokenType : 'Bearer' },
		error: null
	};
};

export const loadOperationsOverview = async (
	fetcher: typeof fetch,
	token: string,
	forceRefresh: boolean
): Promise<ApiResult<OperationsOverview>> => {
	let response: Response;
	try {
		response = await fetcher(
			`${apiBaseUrl()}/api/v1/ops/steama/overview${forceRefresh ? '?refresh=true' : ''}`,
			{
				headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
			}
		);
	} catch {
		return {
			ok: false,
			status: 503,
			data: null,
			error: { code: 'backend_unavailable', message: 'The MSM service is not available yet.' }
		};
	}

	const payload = await safeJson(response);
	if (!response.ok) {
		return {
			ok: false,
			status: response.status,
			data: null,
			error: {
				code: typeof payload.code === 'string' ? payload.code : 'overview_unavailable',
				message:
					typeof payload.message === 'string'
						? payload.message
						: 'The live operations overview could not be loaded.'
			}
		};
	}

	return { ok: true, status: response.status, data: payload as unknown as OperationsOverview, error: null };
};

const loadProtectedResource = async <T>(
	fetcher: typeof fetch,
	token: string,
	path: string,
	fallbackMessage: string,
	body?: unknown
): Promise<ApiResult<T>> => {
	let response: Response;
	try {
		const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
		response = await fetcher(`${apiBaseUrl()}${path}`, body === undefined
			? { headers }
			: { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
	} catch {
		return { ok: false, status: 503, data: null, error: { code: 'backend_unavailable', message: 'The MSM service is not available yet.' } };
	}
	const payload = await safeJson(response);
	if (!response.ok) {
		return {
			ok: false,
			status: response.status,
			data: null,
			error: {
				code: typeof payload.code === 'string' ? payload.code : 'resource_unavailable',
				message: typeof payload.message === 'string' ? payload.message : fallbackMessage
			}
		};
	}
	return { ok: true, status: response.status, data: payload as unknown as T, error: null };
};

export const loadMeter = (fetcher: typeof fetch, token: string, providerId: string) =>
	loadProtectedResource<MeterSummary>(fetcher, token, `/api/v1/ops/steama/meters/${providerId}`, 'The meter could not be loaded.');

export const loadMeterHistory = (fetcher: typeof fetch, token: string, providerId: string, forceRefresh = false) =>
	loadProtectedResource<MeterHistory>(
		fetcher,
		token,
		`/api/v1/ops/steama/meters/${providerId}/history${forceRefresh ? '?refresh=true' : ''}`,
		'The meter history could not be loaded.'
	);

export const loadMeterUsageReport = (
	fetcher: typeof fetch,
	token: string,
	input: { scope: MeterReportScope; meterIds: string[]; from: string; to: string; forceRefresh?: boolean }
) => {
	const query = new URLSearchParams({ scope: input.scope, from: input.from, to: input.to });
	if (input.meterIds.length > 0) query.set('meterIds', input.meterIds.join(','));
	if (input.forceRefresh) query.set('refresh', 'true');
	return loadProtectedResource<MeterUsageReport>(
		fetcher,
		token,
		`/api/v1/ops/steama/reports/meters?${query.toString()}`,
		'The meter usage report could not be generated.'
	);
};

export const loadCustomer = (fetcher: typeof fetch, token: string, providerId: string, forceRefresh = false) =>
	loadProtectedResource<CustomerDetail>(fetcher, token, `/api/v1/ops/steama/customers/${providerId}${forceRefresh ? '?refresh=true' : ''}`, 'The customer account could not be loaded.');

export const loadSourcePower = (fetcher: typeof fetch, token: string) =>
  loadProtectedResource<SourcePower>(fetcher, token, '/api/v1/ops/steama/source-power', 'Power readings are temporarily unavailable.');

export const loadSourceIntervals = (fetcher: typeof fetch, token: string, forceRefresh: boolean) =>
	loadProtectedResource<SourceIntervals>(fetcher, token,
		`/api/v1/ops/steama/source-intervals${forceRefresh ? '?refresh=true' : ''}`,
		'Hourly source readings are temporarily unavailable.');

export const loadEnergyMix = (
	fetcher: typeof fetch,
	token: string,
	period: EnergyMixPeriod,
	forceRefresh = false,
	range?: { from: string; to: string }
) => {
	const query = new URLSearchParams({ period });
	if (forceRefresh) query.set('refresh', 'true');
	if (range) {
		query.set('from', range.from);
		query.set('to', range.to);
	}
	return loadProtectedResource<EnergyMix>(
		fetcher,
		token,
		`/api/v1/ops/steama/energy-mix?${query.toString()}`,
		'The energy contribution analysis could not be loaded.'
	);
};

export const loadUsagePerformance = (
	fetcher: typeof fetch,
	token: string,
	period: EnergyMixPeriod,
	forceRefresh: boolean,
	range: { from: string; to: string }
) => {
	const query = new URLSearchParams({ ...range, period, refresh: String(forceRefresh) });
	return loadProtectedResource<UsagePerformance>(
		fetcher, token, `/api/v1/ops/steama/usage-performance?${query}`,
		'Energy usage could not be loaded.'
	);
};

export const loadFloorAnalysis = (
	fetcher: typeof fetch,
	token: string,
	period: EnergyMixPeriod,
	forceRefresh = false,
	range?: { from: string; to: string }
) => {
	const query = new URLSearchParams({ period });
	if (forceRefresh) query.set('refresh', 'true');
	if (range) {
		query.set('from', range.from);
		query.set('to', range.to);
	}
	return loadProtectedResource<FloorAnalysis>(
		fetcher,
		token,
		`/api/v1/ops/steama/floors?${query.toString()}`,
		'The floor-by-floor analysis could not be loaded.'
	);
};

export const recordFloorTenancy = async (
	fetcher: typeof fetch,
	token: string,
	input: { providerCustomerId: string; tenantName: string; effectiveFrom: string; evidenceReference: string }
): Promise<ApiResult<FloorPositionTenancyTimeline>> => {
	let response: Response;
	try {
		response = await fetcher(`${apiBaseUrl()}/api/v1/ops/floor-tenancies`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
			body: JSON.stringify(input)
		});
	} catch {
		return { ok: false, status: 503, data: null, error: { code: 'backend_unavailable', message: 'The MSM service is not available yet.' } };
	}
	const payload = await safeJson(response);
	if (!response.ok) {
		return {
			ok: false,
			status: response.status,
			data: null,
			error: {
				code: typeof payload.code === 'string' ? payload.code : 'tenancy_save_failed',
				message: typeof payload.message === 'string' ? payload.message : 'The tenant history record could not be saved.'
			}
		};
	}
	return { ok: true, status: response.status, data: payload as unknown as FloorPositionTenancyTimeline, error: null };
};

export const loadAedcBills = (fetcher: typeof fetch, token: string, limit = 24, id?: string) =>
	loadProtectedResource<{ bills: AedcBill[] }>(
		fetcher,
		token,
		`/api/v1/aedc-bills?limit=${limit}` + (id ? '&id=' + encodeURIComponent(id) : ''),
		'The AEDC bill register could not be loaded.'
	);

export const loadSteamaIntelligence = (
	fetcher: typeof fetch,
	token: string,
	forceRefresh = false,
	days = 30
) => {
	const query = new URLSearchParams({ days: String(days) });
	if (forceRefresh) query.set('refresh', 'true');
	return loadProtectedResource<SteamaIntelligenceSnapshot>(
		fetcher,
		token,
		`/api/v1/ops/steama/intelligence?${query.toString()}`,
		'The SteamaCo intelligence view could not be loaded.'
	);
};

export const loadLatestAedcBill = (fetcher: typeof fetch, token: string) =>
	loadProtectedResource<{ bill: AedcBill | null }>(
		fetcher,
		token,
		'/api/v1/aedc-bills/latest',
		'The latest AEDC bill could not be loaded.'
	);

export const recordAedcBill = async (
	fetcher: typeof fetch,
	token: string,
	input: AedcBillInput
): Promise<ApiResult<AedcBill>> => {
	let response: Response;
	try {
		response = await fetcher(`${apiBaseUrl()}/api/v1/aedc-bills`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
			body: JSON.stringify(input)
		});
	} catch {
		return { ok: false, status: 503, data: null, error: { code: 'backend_unavailable', message: 'The MSM service is not available yet.' } };
	}
	const payload = await safeJson(response);
	if (!response.ok) {
		return {
			ok: false,
			status: response.status,
			data: null,
			error: {
				code: typeof payload.code === 'string' ? payload.code : 'aedc_bill_save_failed',
				message: typeof payload.message === 'string' ? payload.message : 'The AEDC bill could not be saved.'
			}
		};
	}
	return { ok: true, status: response.status, data: payload as unknown as AedcBill, error: null };
};

interface CustomerPurchaseRegister {
  emailEnabled: boolean;
  paymentsEnabled: boolean;
  paidTodayKobo: number;
  creditedTodayKobo: number;
  waitingForCredit: number;
  purchases: {
    id: string;
    reference: string;
    digitalNumber: string;
    meterNumber: string;
    email: string;
    customerName: string;
    amountKobo: number;
    tariffKobo: number;
    state: 'awaiting_payment' | 'payment_reported' | 'payment_closed' | 'payment_review' | 'paid' | 'posting' | 'credit_review' | 'credited' | 'refund_hold';
    method: 'manual_transfer' | 'paystack';
    payerName: string | null;
    transferReference: string | null;
    transferAccount: { bankName: string; accountName: string; accountNumber: string } | null;
    verifiedBy: string | null;
    paymentReportedAt: string | null;
    paidAt: string | null;
    creditedAt: string | null;
    paystackId: string | null;
    providerTransactionId: string | null;
    balanceAfter: string | null;
    pendingApproval: boolean;
    reviewReason: string | null;
    instruction: string | null;
    createdAt: string;
  }[];
  meters: {
    digitalNumber: string;
    meterNumber: string;
    email: string;
    customerName: string;
    verifiedAt: string | null;
    active: boolean;
    occupancyFrom: string;
    occupancyTo: string | null;
  }[];
}

export const staffProfile = <T>(fetcher: typeof fetch, token: string, body?:object) =>
  loadProtectedResource<T>(fetcher,token,'/api/v1/ops/profile','Your profile is temporarily unavailable.',body);

export const administration = <T>(fetcher: typeof fetch, token: string, path: string, body?: object) =>
  loadProtectedResource<T>(fetcher,token,'/api/v1/ops/administration'+path,'Administration is temporarily unavailable.',body);

export const financial = <T>(fetcher: typeof fetch, token: string, path: string, data?: object) =>
  loadProtectedResource<T>(fetcher,token,'/api/v1/ops/financial'+path,'Financial reconciliation is temporarily unavailable.',data);

export const portalOperations = <T>(fetcher: typeof fetch, token: string, path: string, data?: object) =>
  loadProtectedResource<T>(fetcher, token, '/api/v1/ops/customer-portal' + path, 'Customer operations are temporarily unavailable.', data);

export const loadCollections = (fetcher: typeof fetch, token: string, query: URLSearchParams) =>
  loadProtectedResource<CollectionsLedger>(fetcher, token, '/api/v1/ops/customer-portal/collections?' + query,
    'The collections ledger is temporarily unavailable.');

export const loadExecutiveFinance = (fetcher: typeof fetch, token: string, query: URLSearchParams) =>
	loadProtectedResource<ExecutiveFinance>(fetcher, token, '/api/v1/ops/executive/finance?' + query,
		'Executive financial figures are temporarily unavailable.');

export const loadExecutiveEnergy = (fetcher: typeof fetch, token: string, query: URLSearchParams) =>
	loadProtectedResource<ExecutiveEnergy>(fetcher, token, '/api/v1/ops/executive/energy?' + query,
		'Executive energy figures are temporarily unavailable.');

export const loadCustomerPurchaseRegister = (fetcher: typeof fetch, token: string, query = '') =>
  loadProtectedResource<CustomerPurchaseRegister>(
    fetcher, token, '/api/v1/ops/customer-portal/register' + query, 'The customer purchase register is unavailable.'
  );

export const issueCustomerMeter = (fetcher: typeof fetch, token: string, assignment: { digitalNumber: string; meterNumber: string; email: string; moveIn?: string }) =>
  loadProtectedResource<{ digitalNumber: string }>(
    fetcher, token, '/api/v1/ops/customer-portal/meters', 'The meter assignment could not be issued.', assignment
  );

export const recheckCustomerPurchase = (fetcher: typeof fetch, token: string, id: string) =>
  loadProtectedResource<{ scheduled: boolean }>(
    fetcher, token, '/api/v1/ops/customer-portal/orders/' + encodeURIComponent(id) + '/check',
    'The purchase could not be checked.', {}
  );

export const approveCustomerTransfer = (fetcher: typeof fetch, token: string, id: string, receipt: {
  amountKobo: number;
  reference: string;
  bankReceiptVerified: boolean;
}) => loadProtectedResource<{ approved: boolean; pendingApproval?: boolean }>(
  fetcher, token, '/api/v1/ops/customer-portal/orders/' + encodeURIComponent(id) + '/approve-transfer',
  'The bank transfer could not be approved.', receipt
);
