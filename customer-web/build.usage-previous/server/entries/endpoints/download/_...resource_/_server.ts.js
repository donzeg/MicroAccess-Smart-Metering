import { i as redirect, t as error } from "../../../../chunks/exports.js";
// src/routes/download/[...resource]/+server.ts
var GET = async ({ cookies, fetch, params, url }) => {
	const token = cookies.get("msm_customer_portal");
	if (!token) redirect(303, "/");
	const resource = params.resource;
	if (!/^(?:orders\/[a-f\d-]{36}\/receipt|meters\/[A-Z0-9-]{4,32}\/activity|cases\/[a-f\d-]{36}\/files\/[a-f\d-]{36})$/.test(resource)) error(404, "Download unavailable.");
	const api = (process.env.MSM_API_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
	const query = new URLSearchParams();
	for (const field of [
		"from",
		"to",
		"group"
	]) {
		const value = url.searchParams.get(field);
		if (value) query.set(field, value);
	}
	if (resource.endsWith("/activity")) {
		query.set("download", "pdf");
		query.set("report", url.searchParams.get("report") === "usage" ? "usage" : "statement");
	}
	if (url.searchParams.get("print") === "1") query.set("display", "inline");
	const response = await fetch(api + "/api/v1/customer-portal/" + resource + "?" + query, {
		headers: { Authorization: "Bearer " + token },
		signal: AbortSignal.timeout(22e3)
	});
	if (!response.ok) error(response.status, "Download unavailable.");
	return new Response(response.body, { headers: {
		"Content-Type": response.headers.get("content-type") ?? "application/octet-stream",
		"Content-Disposition": response.headers.get("content-disposition") ?? "attachment",
		"X-Content-Type-Options": "nosniff",
		"Cache-Control": "private,no-store"
	} });
};
export { GET };

//# sourceMappingURL=_server.ts.js.map