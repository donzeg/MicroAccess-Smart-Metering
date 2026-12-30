import { i as redirect } from "../../../chunks/exports.js";
// src/routes/payment-return/+server.ts
var GET = ({ url }) => {
	const reference = url.searchParams.get("reference") ?? "";
	const order = /^MSM-PAY-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(reference);
	redirect(303, order ? "/?order=" + order[1] : "/");
};
export { GET };

//# sourceMappingURL=_server.ts.js.map