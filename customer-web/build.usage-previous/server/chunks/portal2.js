// src/lib/portal.ts
var purchaseStates = {
	awaiting_payment: "Awaiting payment",
	payment_reported: "Payment reported",
	payment_closed: "Payment closed",
	payment_review: "Payment needs review",
	paid: "Payment confirmed · Credit pending",
	posting: "Payment confirmed · Credit pending",
	credit_review: "Payment confirmed · Credit under review",
	credited: "Credit applied",
	refund_hold: "Refund under review"
};
var historyStatuses = {
	awaiting_payment: "Awaiting payment",
	payment_reported: "Payment reported",
	payment_review: "Payment needs review",
	confirmed: "Payment confirmed · Credit pending",
	credit_review: "Payment confirmed · Credit under review",
	credited: "Credit applied",
	payment_closed: "Payment closed",
	refund_hold: "Refund under review"
};
var awaitingCustomer = (order) => order.state === "awaiting_payment" || order.transferCorrection === true;
var pendingPurchase = (order) => ![
	"credited",
	"payment_closed",
	"refund_hold"
].includes(order.state);
var timestamp = (value) => new Intl.DateTimeFormat("en-NG", {
	timeZone: "Africa/Lagos",
	dateStyle: "medium",
	timeStyle: "short"
}).format(new Date(value)) + " WAT";
var naira = (kobo) => new Intl.NumberFormat("en-NG", {
	style: "currency",
	currency: "NGN"
}).format(kobo / 100);
var units = (kobo, tariffKobo) => new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 }).format(kobo / tariffKobo);
function meterLabel(meters, digitalNumber) {
	const meter = meters.find((item) => item.digitalNumber === digitalNumber);
	if (!meter?.meterEnding) return digitalNumber;
	const suffix = "•••• " + meter.meterEnding;
	return meters.some((item) => item.digitalNumber !== digitalNumber && item.meterEnding === meter.meterEnding) ? suffix + " · " + digitalNumber : suffix;
}
var reportViews = [
	{
		key: "usage",
		label: "Usage reports"
	},
	{
		key: "statements",
		label: "Statements"
	},
	{
		key: "receipts",
		label: "Receipts"
	}
];
var caseStatus = {
	open: "Open",
	waiting_customer: "Waiting for your reply",
	resolved: "Resolved"
};
export { naira as a, reportViews as c, meterLabel as i, timestamp as l, caseStatus as n, pendingPurchase as o, historyStatuses as r, purchaseStates as s, awaitingCustomer as t, units as u };

//# sourceMappingURL=portal2.js.map