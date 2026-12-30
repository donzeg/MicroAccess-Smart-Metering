import { t as error } from "../../../chunks/exports.js";
// src/routes/branding-logo/+server.ts
var GET = async ({ fetch }) => {
	const result = await fetch((process.env.MSM_API_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "") + "/api/v1/customer-portal/logo", { signal: AbortSignal.timeout(5e3) }).catch(() => null);
	if (!result?.ok || !result.body) error(404, "Logo unavailable.");
	return new Response(result.body, { headers: {
		"Content-Type": "image/png",
		"Cache-Control": "public, max-age=60",
		"X-Content-Type-Options": "nosniff"
	} });
};
export { GET };

//# sourceMappingURL=_server.ts.js.map