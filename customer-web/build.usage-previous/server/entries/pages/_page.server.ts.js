import { i as redirect, n as fail } from "../../chunks/exports.js";
import { c as reportViews } from "../../chunks/portal2.js";
import { n as request, r as sessionName, t as cookieOptions } from "../../chunks/portal.js";
import { randomUUID } from "node:crypto";
// src/routes/+page.server.ts
var authSession = (token) => token || redirect(303, "/");
async function supportForm(form) {
	const file = form.get("file");
	if (file instanceof File && file.size > 491520) return null;
	const attachment = file instanceof File && file.size ? {
		type: file.type,
		data: Buffer.from(await file.arrayBuffer()).toString("base64")
	} : void 0;
	return {
		message: String(form.get("message") ?? ""),
		attachment
	};
}
var tabs = [
	"meters",
	"purchase",
	"history",
	"notifications",
	"reports",
	"settings",
	"support"
];
var emptyViews = {
	tab: "meters",
	report: "usage",
	activity: null,
	receipts: null,
	inbox: null,
	overview: null,
	history: null,
	usageMeter: null,
	filters: {
		meter: "",
		status: "",
		reference: "",
		from: "",
		to: ""
	},
	inboxView: "unread",
	repeatAmount: void 0,
	requestedOrder: false,
	cases: [],
	thread: null,
	selected: null,
	from: "",
	to: "",
	group: "day",
	supportOrder: null
};
function portalDestination(value, origin) {
	if (!value.startsWith("/?")) return "";
	const destination = new URL(value, origin);
	if (destination.origin !== origin || destination.pathname !== "/") return "";
	const { searchParams } = destination;
	if (!searchParams.has("order") && !tabs.some((tab) => tab === searchParams.get("tab"))) return "";
	const allowed = [
		"order",
		"tab",
		"meter",
		"case",
		"purchase",
		"repeat",
		"report",
		"group",
		"view",
		"reference",
		"status",
		"from",
		"to",
		"page"
	];
	return "/?" + new URLSearchParams([...searchParams].filter(([name]) => allowed.includes(name))) + destination.hash;
}
function amountKobo(amount) {
	if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount)) return null;
	const kobo = Math.round(Number(amount) * 100);
	return kobo > 0 && kobo <= 2147483647 ? kobo : null;
}
var load = async ({ cookies, url, setHeaders, fetch, depends }) => {
	setHeaders({ "Cache-Control": "private, no-store" });
	depends("msm:customer-order");
	const token = cookies.get(sessionName);
	const registration = url.searchParams.has("register");
	const returnTo = portalDestination(url.searchParams.get("next") ?? "/" + url.search, url.origin);
	const legacyAddMeter = url.searchParams.has("add-meter");
	let availability = {
		emailEnabled: true,
		paymentsEnabled: false
	};
	if (!token) {
		if (legacyAddMeter) redirect(303, "/");
		availability = (await request(fetch, "/availability")).data ?? {
			...availability,
			emailEnabled: false
		};
		return {
			...emptyViews,
			registration,
			availability,
			returnTo,
			account: null,
			meter: null,
			order: null,
			error: null
		};
	}
	const result = await request(fetch, "/account", token);
	if (!result.data) {
		if (result.status === 401) {
			cookies.delete(sessionName, cookieOptions(url));
			redirect(303, registration ? "/?register=1" : returnTo ? "/?next=" + encodeURIComponent(returnTo) : "/");
		}
		return {
			...emptyViews,
			registration,
			availability,
			returnTo,
			account: null,
			meter: null,
			order: null,
			error: result.message
		};
	}
	if (registration || legacyAddMeter) redirect(303, "/?tab=settings#add-meter");
	const orderId = url.searchParams.get("order");
	const requestedTab = url.searchParams.get("tab");
	const requestedMeter = url.searchParams.get("meter");
	const reportShortcut = reportViews.find((view) => view.key === requestedTab)?.key;
	const report = reportShortcut ?? reportViews.find((view) => view.key === url.searchParams.get("report"))?.key ?? "usage";
	const tab = orderId ? "purchase" : reportShortcut ? "reports" : tabs.find((item) => item === requestedTab) ?? (requestedMeter && !requestedTab ? "purchase" : "meters");
	const meter = result.data.meters.find((entry) => entry.digitalNumber === requestedMeter) ?? (tab === "reports" || tab === "support" ? result.data.meters[0] : void 0);
	const selected = meter?.digitalNumber ?? null;
	const usageMeter = tab === "meters" ? (meter ?? result.data.meters.find((entry) => entry.active))?.digitalNumber ?? null : null;
	const activityMeter = selected ?? usageMeter;
	const from = url.searchParams.get("from") ?? "";
	const to = url.searchParams.get("to") ?? "";
	const group = url.searchParams.get("group") ?? "day";
	const dates = new URLSearchParams({
		group,
		...from ? { from } : {},
		...to ? { to } : {}
	});
	const activityDates = tab === "meters" ? new URLSearchParams({ group: "day" }) : dates;
	const filters = {
		meter: requestedMeter ?? "",
		status: url.searchParams.get("status") ?? "",
		reference: url.searchParams.get("reference") ?? "",
		from,
		to
	};
	const historyQuery = new URLSearchParams(Object.entries({
		...filters,
		page: url.searchParams.get("page") ?? ""
	}).filter(([, value]) => value));
	const inboxView = url.searchParams.get("view") === "all" ? "all" : "unread";
	if (tab === "notifications") depends("msm:customer-notices");
	const meterTab = tab === "meters" || tab === "reports" && report !== "receipts";
	const repeatId = url.searchParams.get("repeat");
	const [activity, receipts, inbox, caseList, supportOrder, quote, order, overview, history, repeat] = await Promise.all([
		meterTab && activityMeter ? request(fetch, "/meters/" + encodeURIComponent(activityMeter) + "/activity?" + activityDates, token) : null,
		tab === "reports" && report === "receipts" && selected ? request(fetch, "/receipts?" + new URLSearchParams({
			...Object.fromEntries(dates),
			meter: selected
		}), token) : null,
		tab === "settings" || tab === "notifications" ? request(fetch, tab === "settings" ? "/inbox" : "/inbox?view=" + inboxView, token) : null,
		tab === "support" ? request(fetch, "/cases", token) : null,
		tab === "support" && url.searchParams.has("purchase") ? request(fetch, "/orders/" + encodeURIComponent(url.searchParams.get("purchase")), token) : null,
		tab === "purchase" && !orderId && meter?.active !== false && selected ? request(fetch, "/meters/" + encodeURIComponent(selected), token) : null,
		orderId ? request(fetch, "/orders/" + encodeURIComponent(orderId), token) : null,
		tab === "meters" ? request(fetch, "/meter-overview", token) : null,
		tab === "history" ? request(fetch, "/orders?" + historyQuery, token) : null,
		tab === "purchase" && !orderId && repeatId && selected && meter?.active ? request(fetch, "/orders/" + encodeURIComponent(repeatId), token) : null
	]);
	const openCase = caseList?.data?.cases.find((item) => item.id === url.searchParams.get("case"));
	const thread = openCase ? await request(fetch, "/cases/" + openCase.id, token) : null;
	const previous = repeat?.data;
	return {
		...emptyViews,
		returnTo,
		tab,
		report,
		selected,
		from,
		to,
		group,
		activity: activity?.data ?? null,
		receipts: receipts?.data ?? null,
		inbox: inbox?.data ?? null,
		inboxView,
		overview: overview?.data?.meters ?? null,
		usageMeter,
		history: history?.data ?? null,
		filters,
		requestedOrder: Boolean(orderId),
		repeatAmount: previous?.state === "credited" && previous.digitalNumber === selected && !previous.refund?.reversed_at && !previous.refund?.bank_returned_at ? previous.amountKobo / 100 : void 0,
		cases: caseList?.data?.cases ?? [],
		thread: openCase && thread?.data ? {
			case: openCase,
			messages: thread.data.messages
		} : null,
		supportOrder: supportOrder?.data ?? null,
		registration,
		availability,
		account: result.data,
		meter: quote?.data ?? null,
		order: order?.data ?? null,
		error: order?.message ?? quote?.message ?? activity?.message ?? receipts?.message ?? inbox?.message ?? caseList?.message ?? thread?.message ?? supportOrder?.message ?? overview?.message ?? history?.message ?? null
	};
};
var actions = {
	requestCode: async ({ fetch, request: incoming, url }) => {
		const form = await incoming.formData();
		const email = String(form.get("email") ?? "").trim().toLowerCase();
		const digitalNumber = String(form.get("digitalNumber") ?? "").trim().toUpperCase();
		const returnTo = portalDestination(String(form.get("returnTo") ?? ""), url.origin);
		const result = await request(fetch, "/email/request", void 0, {
			email,
			digitalNumber
		});
		if (!result.data) return fail(result.status, {
			message: result.message,
			email,
			digitalNumber,
			returnTo,
			codeSent: form.has("resend")
		});
		return {
			email,
			digitalNumber,
			returnTo,
			codeSent: true
		};
	},
	verify: async ({ cookies, fetch, request: incoming, url }) => {
		const form = await incoming.formData();
		const email = String(form.get("email") ?? "");
		const digitalNumber = String(form.get("digitalNumber") ?? "");
		const returnTo = portalDestination(String(form.get("returnTo") ?? ""), url.origin);
		const result = await request(fetch, "/email/verify", void 0, {
			email,
			digitalNumber,
			code: String(form.get("code") ?? "").trim()
		});
		if (!result.data) return fail(result.status, {
			message: result.message,
			email,
			digitalNumber,
			returnTo,
			codeSent: true
		});
		cookies.set(sessionName, result.data.token, {
			...cookieOptions(url),
			maxAge: result.data.expiresIn
		});
		redirect(303, returnTo || (digitalNumber ? "/?tab=meters&meter=" + encodeURIComponent(digitalNumber) : "/?tab=meters"));
	},
	addMeter: async ({ cookies, fetch, request: incoming, url }) => {
		const token = cookies.get(sessionName);
		if (!token) redirect(303, "/");
		const form = await incoming.formData();
		const meterNumber = String(form.get("digitalNumber") ?? "").trim().toUpperCase();
		const result = await request(fetch, "/meters", token, { digitalNumber: meterNumber });
		if (result.status === 401) {
			cookies.delete(sessionName, cookieOptions(url));
			redirect(303, "/");
		}
		if (!result.data) return fail(result.status, {
			message: result.message,
			meterNumber
		});
		redirect(303, "/?tab=meters&meter=" + encodeURIComponent(result.data.digitalNumber));
	},
	reviewPurchase: async ({ cookies, request: incoming, url }) => {
		authSession(cookies.get(sessionName));
		const form = await incoming.formData();
		const amount = String(form.get("amount") ?? "").trim();
		const reviewAmount = amountKobo(amount);
		if (!reviewAmount) return fail(400, {
			message: "Enter a valid purchase amount in naira and kobo.",
			amount
		});
		return {
			amount,
			reviewAmount,
			reviewId: randomUUID(),
			reviewMeter: url.searchParams.get("meter")
		};
	},
	editPurchase: async ({ cookies, request: incoming }) => {
		authSession(cookies.get(sessionName));
		return { amount: String((await incoming.formData()).get("amount") ?? "").trim() };
	},
	purchase: async ({ cookies, fetch, request: incoming }) => {
		const token = cookies.get(sessionName);
		if (!token) redirect(303, "/");
		const form = await incoming.formData();
		const amount = String(form.get("amount") ?? "").trim();
		const reviewId = String(form.get("id") ?? "");
		const reviewMeter = String(form.get("digitalNumber") ?? "");
		const kobo = amountKobo(amount);
		if (!kobo) return fail(400, {
			message: "Enter a valid purchase amount in naira and kobo.",
			amount
		});
		const result = await request(fetch, "/orders", token, {
			id: reviewId,
			digitalNumber: reviewMeter,
			amountKobo: kobo,
			tariffKobo: Number(form.get("tariffKobo"))
		});
		if (!result.data) return fail(result.status, {
			message: result.message,
			amount,
			reviewAmount: kobo,
			reviewId,
			reviewMeter
		});
		redirect(303, "/?order=" + encodeURIComponent(result.data.id));
	},
	reportPayment: async ({ cookies, fetch, request: incoming }) => {
		const token = cookies.get(sessionName);
		if (!token) redirect(303, "/");
		const form = await incoming.formData();
		const id = String(form.get("id") ?? "");
		const payerName = String(form.get("payerName") ?? "").trim();
		const reference = String(form.get("reference") ?? "").trim();
		const result = await request(fetch, "/orders/" + encodeURIComponent(id) + "/report-payment", token, {
			payerName,
			reference
		});
		if (!result.data) return fail(result.status, {
			message: result.message,
			payerName,
			transferReference: reference
		});
		redirect(303, "/?order=" + encodeURIComponent(result.data.id));
	},
	threshold: async ({ cookies, fetch, request: incoming }) => {
		const token = authSession(cookies.get(sessionName));
		const form = await incoming.formData();
		const meter = String(form.get("digitalNumber") ?? "");
		const amount = String(form.get("threshold") ?? "");
		const result = await request(fetch, "/meters/" + encodeURIComponent(meter) + "/threshold", token, { thresholdKobo: amount ? Math.round(Number(amount) * 100) : null });
		if (!result.data) return fail(result.status, { message: result.message });
		return { saved: "Low-balance alert saved." };
	},
	readNotice: async ({ cookies, fetch, request: incoming, url }) => {
		const token = authSession(cookies.get(sessionName));
		const form = await incoming.formData();
		const result = await request(fetch, "/inbox/read", token, form.has("all") ? { all: true } : { id: form.get("id") });
		if (!result.data) return fail(result.status, { message: result.message });
		const destination = form.has("open") && result.data.href ? portalDestination(result.data.href, url.origin) : "";
		redirect(303, destination || "/?tab=notifications" + (url.searchParams.get("view") === "all" ? "&view=all" : ""));
	},
	preferences: async ({ cookies, fetch, request: incoming }) => {
		const token = authSession(cookies.get(sessionName));
		const form = await incoming.formData();
		const result = await request(fetch, "/preferences", token, {
			optionalEmail: form.has("optionalEmail"),
			monthlySummary: form.has("monthlySummary")
		});
		if (!result.data) return fail(result.status, { message: result.message });
		return { saved: "Email preferences saved." };
	},
	support: async ({ cookies, fetch, request: incoming }) => {
		const token = authSession(cookies.get(sessionName));
		const form = await incoming.formData();
		const input = await supportForm(form);
		if (!input) return fail(400, { message: "Use an attachment of 480 KB or less." });
		const result = await request(fetch, "/cases", token, {
			...input,
			subject: form.get("subject"),
			digitalNumber: form.get("digitalNumber"),
			orderId: form.get("orderId") || void 0
		});
		if (!result.data) return fail(result.status, { message: result.message });
		redirect(303, "/?tab=support&case=" + result.data.id);
	},
	supportReply: async ({ cookies, fetch, request: incoming }) => {
		const token = authSession(cookies.get(sessionName));
		const form = await incoming.formData();
		const id = encodeURIComponent(String(form.get("caseId") ?? ""));
		const input = await supportForm(form);
		if (!input) return fail(400, { message: "Use an attachment of 480 KB or less." });
		const result = await request(fetch, "/cases/" + id, token, input);
		if (!result.data) return fail(result.status, { message: result.message });
		redirect(303, "/?tab=support&case=" + id);
	},
	signOut: async ({ cookies, url }) => {
		cookies.delete(sessionName, cookieOptions(url));
		redirect(303, "/");
	}
};
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map