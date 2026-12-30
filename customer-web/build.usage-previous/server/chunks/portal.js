// src/lib/server/portal.ts
var sessionName = "msm_customer_portal";
var cookieOptions = (url) => ({
	path: "/",
	httpOnly: true,
	sameSite: "lax",
	secure: url.protocol === "https:"
});
var api = () => (process.env.MSM_API_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
async function request(fetcher, path, token, data) {
	try {
		const response = await fetcher(api() + "/api/v1/customer-portal" + path, {
			method: data ? "POST" : "GET",
			headers: {
				...data ? { "Content-Type": "application/json" } : {},
				...token ? { Authorization: "Bearer " + token } : {}
			},
			body: data ? JSON.stringify(data) : void 0,
			signal: AbortSignal.timeout(22e3)
		});
		const body = await response.json();
		return response.ok ? {
			data: body,
			status: response.status,
			message: null
		} : {
			data: null,
			status: response.status,
			message: response.status < 500 ? body.message ?? "The request could not be completed." : path.startsWith("/email") ? "Email verification is temporarily unavailable." : "The service is temporarily unavailable."
		};
	} catch {
		return {
			data: null,
			status: 503,
			message: "The service is temporarily unavailable."
		};
	}
}
export { request as n, sessionName as r, cookieOptions as t };

//# sourceMappingURL=portal.js.map