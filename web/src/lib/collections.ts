import { formatNaira } from '#lib/format.js';

export interface CollectionSummary {
	orders: number;
	payments: number;
	grossKobo: number;
	creditedKobo: number;
	refundedKobo: number;
	netKobo: number;
	reversedKobo: number;
	awaitingCredit: number;
}

export interface CollectionOrder {
	id: string;
	reference: string;
	customerName: string;
	site: string | null;
	digitalNumber: string;
	meterNumber: string;
	method: 'manual_transfer' | 'paystack';
	paidAt: string;
	creditedAt: string | null;
	refundedAt: string | null;
	reversedAt: string | null;
	providerTransactionId: string | null;
	paymentReference: string | null;
	refundReference: string | null;
	reversalId: string | null;
	collectedKobo: number;
	creditedKobo: number;
	refundedKobo: number;
	reversedKobo: number;
	bankStatus: 'gateway' | 'matched' | 'mismatch' | 'no_statement_entry';
}

export interface CollectionsLedger {
	from: string | null;
	to: string;
	asOf: string;
	page: number;
	pageSize: number;
	summary: CollectionSummary;
	rows: CollectionOrder[];
}

export const bankStatusLabels: Record<CollectionOrder['bankStatus'], string> = {
	matched: 'Bank statement matched',
	mismatch: 'Statement details differ',
	no_statement_entry: 'No imported bank entry',
	gateway: 'Gateway settlement separate'
};

export const collectionMethod = (method: CollectionOrder['method']) => method === 'manual_transfer' ? 'Bank transfer' : 'Paystack';

export const collectionMetrics = (summary: CollectionSummary) => [
	{ label: 'Confirmed collections', value: formatNaira(summary.grossKobo / 100),
		detail: `${summary.payments} confirmed ${summary.payments === 1 ? 'payment' : 'payments'}` },
	{ label: 'Bank refunds recorded', value: formatNaira(summary.refundedKobo / 100), detail: 'By bank return date' },
	{ label: 'Net collections', value: formatNaira(summary.netKobo / 100), detail: 'Confirmed payments less bank refunds' },
	{ label: 'Meter credit posted', value: formatNaira(summary.creditedKobo / 100),
		detail: `${summary.awaitingCredit} paid ${summary.awaitingCredit === 1 ? 'order' : 'orders'} awaiting credit` },
	{ label: 'Meter credit reversed', value: formatNaira(summary.reversedKobo / 100), detail: 'By meter reversal date' }
];

export function collectionsQuery(range: { from?: string | null; to: string }, page?: string) {
	const query = new URLSearchParams({ to: range.to });
	if (range.from) query.set('from', range.from);
	if (page) query.set('page', page);
	return query;
}
