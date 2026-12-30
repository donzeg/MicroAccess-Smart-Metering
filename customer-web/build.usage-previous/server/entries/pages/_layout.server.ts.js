import { t as defaultBrand } from "../../chunks/identity.js";
import { n as request, r as sessionName } from "../../chunks/portal.js";
// src/routes/+layout.server.ts
var load = async ({ cookies, depends, fetch }) => {
	depends("msm:customer-inbox");
	const token = cookies.get(sessionName);
	const [inbox, brand] = await Promise.all([token ? request(fetch, "/inbox/unread", token) : null, request(fetch, "/branding")]);
	return {
		unread: inbox?.data?.unread ?? null,
		branding: brand.data ?? defaultBrand,
		supportEmail: process.env.MSM_CUSTOMER_SUPPORT_EMAIL?.trim()
	};
};
export { load };

//# sourceMappingURL=_layout.server.ts.js.map