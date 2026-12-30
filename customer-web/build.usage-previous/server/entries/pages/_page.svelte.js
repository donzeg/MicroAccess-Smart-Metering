import { a as element, d as attr, f as fallback, g as escape_html, h as to_array, i as derived, l as spread_props, m as run, n as attr_style, o as ensure_array_like, r as attributes, s as head, t as attr_class, u as getContext } from "../../chunks/server2.js";
import "../../chunks/navigation.js";
import "../../chunks/index-server.js";
import { a as naira, c as reportViews, i as meterLabel, l as timestamp, n as caseStatus, r as historyStatuses, s as purchaseStates, t as awaitingCustomer, u as units } from "../../chunks/portal2.js";
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/utils/defaultAttributes.js
/**
* @file
* @license @lucide/svelte v1.72.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var defaultAttributes = {
	xmlns: "http://www.w3.org/2000/svg",
	width: 24,
	height: 24,
	viewBox: "0 0 24 24",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": 2,
	"stroke-linecap": "round",
	"stroke-linejoin": "round"
};
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/utils/mergeClasses.js
/**
* @file
* @license @lucide/svelte v1.72.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* Merges classes into a single string
*
* @param {array} classes
* @returns {string} A string of classes
*/
var mergeClasses = (...classes) => classes.filter((className, index, array) => {
	return Boolean(className) && className.trim() !== "" && array.indexOf(className) === index;
}).join(" ").trim();
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/utils/buildLucideIconNode.js
/**
* @file
* @license @lucide/svelte v1.72.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
function isDefined(value) {
	return value !== null && value !== void 0;
}
/**
* Creates a Lucide icon node (an svgson-like format) from a Lucide icon object.
*
* @param icon The icon to build.
* @param params Additional build parameters.
*/
function buildLucideIconNode(icon, params = {}) {
	const attributeNames = params.attributeNames ?? {};
	const getAttributeName = (attributeName) => attributeNames[attributeName] ?? attributeName;
	const viewBoxWidth = icon.size ?? icon.width ?? defaultAttributes["width"];
	const viewBoxHeight = icon.size ?? icon.height ?? defaultAttributes["height"];
	const aliasClassNames = icon.aliases?.filter((alias) => typeof alias === "string" && alias.trim() !== "").map((alias) => `lucide-${alias}`) ?? [];
	const iconClassNames = [...icon.name ? [`lucide-${icon.name}`] : [], ...aliasClassNames];
	const classNamesFromClassName = params.className?.split(" ").filter(Boolean) ?? [];
	const className = params.includeDefaultClasses === false ? mergeClasses(...classNamesFromClassName) : mergeClasses("lucide", ...iconClassNames, ...classNamesFromClassName);
	const calculatedStrokeWidth = params.absoluteStrokeWidth ? Number(params.strokeWidth ?? defaultAttributes["stroke-width"]) * Number(icon.size ?? icon.width ?? defaultAttributes["width"]) / Number(params.size ?? params.width ?? defaultAttributes["width"]) : params.strokeWidth ?? defaultAttributes["stroke-width"];
	return [
		"svg",
		{
			...Object.entries(defaultAttributes).reduce((attrs, [attrName, value]) => {
				attrs[getAttributeName(attrName)] = value;
				return attrs;
			}, {}),
			..."color" in params && params.color && { [getAttributeName("stroke")]: params.color },
			..."size" in params && isDefined(params.size) && {
				[getAttributeName("width")]: params.size,
				[getAttributeName("height")]: params.size
			},
			..."width" in params && isDefined(params.width) && { [getAttributeName("width")]: params.width },
			..."height" in params && isDefined(params.height) && { [getAttributeName("height")]: params.height },
			[getAttributeName("stroke-width")]: calculatedStrokeWidth,
			...className && { [getAttributeName("class")]: className },
			[getAttributeName("viewBox")]: `0 0 ${viewBoxWidth} ${viewBoxHeight}`,
			...params.hasA11yProp === false ? { [getAttributeName("aria-hidden")]: "true" } : {},
			..."attributes" in params && params.attributes
		},
		icon.node.map((child) => {
			const [name, attrs, children] = child;
			const nextAttrs = params.nonScalingStroke ? {
				[getAttributeName("vector-effect")]: "non-scaling-stroke",
				...attrs
			} : attrs;
			return children ? [
				name,
				nextAttrs,
				children
			] : [name, nextAttrs];
		})
	];
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/utils/hasA11yProp.js
/**
* @file
* @license @lucide/svelte v1.72.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* Check if a component has an accessibility prop
*
* @param {object} props
* @returns {boolean} Whether the component has an accessibility prop
*/
var hasA11yProp = (props) => {
	for (const prop in props) if (prop.startsWith("aria-") || prop === "role" || prop === "title") return true;
	return false;
};
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/context.js
/**
* @file
* @license @lucide/svelte v1.72.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LucideContext = Symbol("lucide-context");
var getLucideContext = () => getContext(LucideContext);
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/Icon.svelte
function Icon($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const globalProps = getLucideContext() ?? {};
		const { color = globalProps.color ?? "currentColor", size = globalProps.size ?? 24, width = size, height = size, strokeWidth = globalProps.strokeWidth ?? 2, absoluteStrokeWidth = globalProps.absoluteStrokeWidth ?? false, nonScalingStroke = globalProps.nonScalingStroke ?? false, iconNode = [], icon = {
			node: iconNode,
			aliases: [],
			size: 24
		}, class: propsClass, children, $$slots, $$events, ...props } = $$props;
		const hasAccessibleProp = derived(() => Boolean(children) || hasA11yProp(props));
		const $$d = derived(() => buildLucideIconNode(icon, {
			color,
			width,
			height,
			strokeWidth,
			absoluteStrokeWidth,
			nonScalingStroke,
			className: mergeClasses("lucide-icon", globalProps.class),
			hasA11yProp: hasAccessibleProp(),
			attributes: props
		})), $$derived_array = derived(() => to_array($$d(), 3)), svgAttributes = derived(() => $$derived_array()[1]), builtIconNode = derived(() => fallback($$derived_array()[2], () => [], true));
		const iconAttributes = derived(() => ({
			...svgAttributes(),
			class: [...svgAttributes().class.split(" "), propsClass]
		}));
		$$renderer.push(`<svg${attributes({ ...iconAttributes() }, void 0, void 0, void 0, 3)}><!--[-->`);
		const each_array = ensure_array_like(builtIconNode());
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [tag, attrs] = each_array[$$index];
			element($$renderer, tag, () => {
				$$renderer.push(`${attributes({ ...attrs }, void 0, void 0, void 0, 3)}`);
			});
		}
		$$renderer.push(`<!--]-->`);
		children?.($$renderer);
		$$renderer.push(`<!----></svg>`);
	});
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/arrow-left.svelte
var __iconData$8 = {
	"name": "arrow-left",
	"size": 24,
	"node": [["path", { "d": "m12 19-7-7 7-7" }], ["path", { "d": "M19 12H5" }]]
};
__iconData$8.node;
function Arrow_left($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$8 }]));
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/arrow-right.svelte
var __iconData$7 = {
	"name": "arrow-right",
	"size": 24,
	"node": [["path", { "d": "M5 12h14" }], ["path", { "d": "m12 5 7 7-7 7" }]]
};
__iconData$7.node;
function Arrow_right($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$7 }]));
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/banknote.svelte
var __iconData$6 = {
	"name": "banknote",
	"size": 24,
	"node": [
		["rect", {
			"width": "20",
			"height": "12",
			"x": "2",
			"y": "6",
			"rx": "2"
		}],
		["circle", {
			"cx": "12",
			"cy": "12",
			"r": "2"
		}],
		["path", { "d": "M6 12h.01M18 12h.01" }]
	]
};
__iconData$6.node;
function Banknote($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$6 }]));
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/bell.svelte
var __iconData$5 = {
	"name": "bell",
	"size": 24,
	"node": [["path", { "d": "M10.268 21a2 2 0 0 0 3.464 0" }], ["path", { "d": "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" }]]
};
__iconData$5.node;
function Bell($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$5 }]));
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/check.svelte
var __iconData$4 = {
	"name": "check",
	"size": 24,
	"node": [["path", { "d": "M20 6 9 17l-5-5" }]]
};
__iconData$4.node;
function Check($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$4 }]));
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/circle-question-mark.svelte
var __iconData$3 = {
	"name": "circle-question-mark",
	"size": 24,
	"node": [
		["circle", {
			"cx": "12",
			"cy": "12",
			"r": "10"
		}],
		["path", { "d": "M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5" }],
		["path", { "d": "M12 17h.01" }]
	],
	"aliases": ["help-circle", "circle-help"]
};
__iconData$3.node;
function Circle_question_mark($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$3 }]));
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/download.svelte
var __iconData$2 = {
	"name": "download",
	"size": 24,
	"node": [
		["path", { "d": "M12 15V3" }],
		["path", { "d": "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }],
		["path", { "d": "m7 10 5 5 5-5" }]
	]
};
__iconData$2.node;
function Download($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$2 }]));
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/gauge.svelte
var __iconData$1 = {
	"name": "gauge",
	"size": 24,
	"node": [["path", { "d": "m12 14 4-4" }], ["path", { "d": "M3.34 19a10 10 0 1 1 17.32 0" }]]
};
__iconData$1.node;
function Gauge($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// ../../../home/syeed/Home/Project/MSM/customer-web/node_modules/@lucide/svelte/dist/icons/mail.svelte
var __iconData = {
	"name": "mail",
	"size": 24,
	"node": [["path", { "d": "m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" }], ["rect", {
		"x": "2",
		"y": "4",
		"width": "20",
		"height": "16",
		"rx": "2"
	}]]
};
__iconData.node;
function Mail($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// ../web/static/brand/microaccess-login-logo.webp
var microaccess_login_logo_default = "/_app/immutable/assets/microaccess-login-logo.Q0XZvnkS.webp";
// src/lib/PortalSignIn.svelte
function PortalSignIn($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { registration, emailEnabled, supportEmail, returnTo, form } = $$props;
		let destination = derived(() => form?.returnTo ?? returnTo);
		let emailAction = derived(() => registration ? "?/requestCode&register=1" : "?/requestCode");
		function accessUrl(register) {
			const query = new URLSearchParams();
			if (register) query.set("register", "1");
			else query.set("sign-in", "1");
			if (destination()) query.set("next", destination());
			return "/?" + query + "#sign-in";
		}
		$$renderer.push(`<div class="welcome-grid svelte-u5z373"><section class="intro svelte-u5z373" aria-labelledby="welcome-title"><h1 id="welcome-title" class="svelte-u5z373">Top up your electricity meter</h1> <p class="svelte-u5z373">Pay by bank transfer, track your top-up and download your receipt when the credit reaches your meter.</p> <ol class="svelte-u5z373"><li>Choose your meter and top-up amount.</li> <li>Follow the bank transfer instructions.</li> <li>Track your payment and meter credit.</li></ol></section> <section class="auth svelte-u5z373" id="sign-in" aria-labelledby="sign-in-title"><div class="icon svelte-u5z373">`);
		Mail($$renderer, {
			size: 21,
			"aria-hidden": "true"
		});
		$$renderer.push(`<!----></div> `);
		if (form?.codeSent) $$renderer.push(`<!--[0--><h2 id="sign-in-title" class="svelte-u5z373">Check your email</h2> <p class="svelte-u5z373">If your details match our records, we sent a code to <strong>${escape_html(form.email)}</strong>. It expires after 10 minutes.</p>`);
		else $$renderer.push(`<!--[-1--><h2 id="sign-in-title" class="svelte-u5z373">${escape_html(registration ? "Register your meter" : "Continue with email")}</h2> <p class="svelte-u5z373">${escape_html(registration ? "Use the meter number and email address supplied for your account." : "We’ll send a verification code to the email linked to your meter.")}</p>`);
		$$renderer.push(`<!--]--> `);
		if (form?.message) $$renderer.push(`<!--[0--><p class="error svelte-u5z373" role="alert">${escape_html(form.message)}</p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (!emailEnabled) $$renderer.push(`<!--[0--><p class="error svelte-u5z373" role="status">Email verification is temporarily unavailable.</p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (form?.codeSent) {
			$$renderer.push(`<!--[0--><form method="POST"${attr("action", registration ? "?/verify&register=1" : "?/verify")} class="fields svelte-u5z373"><input type="hidden" name="returnTo"${attr("value", destination())} class="svelte-u5z373"/> <input type="hidden" name="email"${attr("value", form.email)} class="svelte-u5z373"/> <input type="hidden" name="digitalNumber"${attr("value", form.digitalNumber)} class="svelte-u5z373"/> <label for="code" class="svelte-u5z373">Verification code</label> <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required="" class="svelte-u5z373"/> <button class="primary svelte-u5z373" type="submit">Verify email `);
			Arrow_right($$renderer, {
				size: 18,
				"aria-hidden": "true"
			});
			$$renderer.push(`<!----></button></form> <div class="recovery svelte-u5z373"><form method="POST"${attr("action", emailAction())}><input type="hidden" name="returnTo"${attr("value", destination())} class="svelte-u5z373"/> <input type="hidden" name="email"${attr("value", form.email)} class="svelte-u5z373"/> <input type="hidden" name="digitalNumber"${attr("value", form.digitalNumber)} class="svelte-u5z373"/> <input type="hidden" name="resend" value="1" class="svelte-u5z373"/> <button class="text-action svelte-u5z373" type="submit"${attr("disabled", !emailEnabled, true)}>Resend code</button></form> <a${attr("href", accessUrl(registration))}>Change email</a> <a href="#help">Help signing in</a></div>`);
		} else {
			$$renderer.push(`<!--[-1--><form method="POST"${attr("action", emailAction())} class="fields svelte-u5z373"><input type="hidden" name="returnTo"${attr("value", destination())} class="svelte-u5z373"/> `);
			if (registration) $$renderer.push(`<!--[0--><label for="digital-number" class="svelte-u5z373">MicroAccess-issued meter number</label> <input id="digital-number" name="digitalNumber" maxlength="32" placeholder="Enter the full number"${attr("value", form?.digitalNumber ?? "")} required="" class="svelte-u5z373"/>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <label for="email" class="svelte-u5z373">Registered email address</label> <input id="email" type="email" autocomplete="email" name="email"${attr("value", form?.email ?? "")} maxlength="254" placeholder="you@example.com" required="" class="svelte-u5z373"/> <button class="primary svelte-u5z373" type="submit"${attr("disabled", !emailEnabled, true)}>Send verification code `);
			Arrow_right($$renderer, {
				size: 18,
				"aria-hidden": "true"
			});
			$$renderer.push(`<!----></button></form> <div class="alternate svelte-u5z373"><span class="svelte-u5z373">${escape_html(registration ? "Already registered?" : "First time topping up?")}</span> <a${attr("href", accessUrl(!registration))} class="svelte-u5z373">${escape_html(registration ? "Sign in with email" : "Register your meter")}</a></div>`);
		}
		$$renderer.push(`<!--]--></section> <section class="help svelte-u5z373" id="help" aria-labelledby="help-title"><div class="help-title svelte-u5z373">`);
		Circle_question_mark($$renderer, {
			size: 21,
			"aria-hidden": "true"
		});
		$$renderer.push(`<!----><h2 id="help-title" class="svelte-u5z373">Get help</h2></div> <details class="svelte-u5z373"><summary class="svelte-u5z373">I can’t find my meter number or registered email</summary> <p class="svelte-u5z373">Contact the building or site office that assigned your meter for your MicroAccess-issued number and the email on file.</p></details> <details class="svelte-u5z373"><summary class="svelte-u5z373">My verification code hasn’t arrived</summary> <p class="svelte-u5z373">Check your spam folder, confirm your email address and select <strong>Resend code</strong>. Use the latest code you receive.</p></details> <details class="svelte-u5z373"><summary class="svelte-u5z373">I’ve paid and my credit is pending</summary> <p class="svelte-u5z373">Sign in and open <strong>Purchase history</strong>. Select the existing purchase to check its status or ask for help. Keep your bank transfer reference handy.</p></details> `);
		if (supportEmail) $$renderer.push(`<!--[0--><a${attr("href", "mailto:" + supportEmail)}>Email customer support</a>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></section></div>`);
	});
}
// src/lib/MeterOverview.svelte
function MeterOverview($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { meters, overview, activity, usageMeter, purchasesAvailable, selected } = $$props;
		let summaries = derived(() => new Map(overview?.map((meter) => [meter.digitalNumber, meter])));
		let selectedUsage = derived(() => activity?.usage.slice(-7) ?? []);
		let peakUsage = derived(() => Math.max(0, ...selectedUsage().map((item) => item.kwh ?? 0)));
		let usageDescription = derived(() => selectedUsage().map((item) => {
			const date = dayLabel(item.period);
			if (item.kwh === null) return `${date}: no reading`;
			return `${date}: ${item.kwh} kWh${item.partial ? ", partial coverage" : ""}`;
		}).join("; "));
		const energy = (value) => value === null ? "Unavailable" : new Intl.NumberFormat("en-NG", {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		}).format(value) + " kWh";
		const money = (value) => value === null ? "Unavailable" : naira(Math.round(value * 100));
		const rate = (value) => value === null ? null : naira(Math.round(value * 100));
		const barHeight = (value) => value === null || peakUsage() <= 0 ? 0 : Math.max(4, value / peakUsage() * 100);
		function dayLabel(period) {
			const date = /* @__PURE__ */ new Date(`${period}T00:00:00+01:00`);
			return new Intl.DateTimeFormat("en-NG", {
				timeZone: "Africa/Lagos",
				month: "numeric",
				day: "numeric"
			}).format(date);
		}
		$$renderer.push(`<div class="meter-cards svelte-1tidejl">`);
		const each_array = ensure_array_like(meters);
		if (each_array.length !== 0) {
			$$renderer.push("<!--[-->");
			for (let $$index_1 = 0, $$length = each_array.length; $$index_1 < $$length; $$index_1++) {
				let meter = each_array[$$index_1];
				const number = encodeURIComponent(meter.digitalNumber);
				const summary = summaries().get(meter.digitalNumber);
				const balance = summary?.balance ?? null;
				$$renderer.push(`<article class="meter-card svelte-1tidejl"><div class="meter-heading svelte-1tidejl"><div class="meter-icon svelte-1tidejl">`);
				Gauge($$renderer, {
					size: 21,
					"aria-hidden": "true"
				});
				$$renderer.push(`<!----></div> <div class="meter-title svelte-1tidejl"><h2 class="svelte-1tidejl">${escape_html(meter.customerName || "Electricity meter")}</h2><p class="svelte-1tidejl">Meter ${escape_html(meterLabel(meters, meter.digitalNumber))}${escape_html(meter.active ? "" : " · Assignment ended")}</p></div></div> `);
				if (meter.active) {
					$$renderer.push("<!--[0-->");
					if (usageMeter === meter.digitalNumber) {
						$$renderer.push(`<!--[0--><section class="usage svelte-1tidejl" aria-label="Daily meter usage"><div class="usage-heading svelte-1tidejl"><h3 class="svelte-1tidejl">Daily usage</h3><span class="svelte-1tidejl">Last 7 days · kWh</span></div> `);
						if (selectedUsage().length) {
							$$renderer.push(`<!--[0--><div class="usage-chart svelte-1tidejl" role="img"${attr("aria-label", "Recorded usage: " + usageDescription())}><!--[-->`);
							const each_array_1 = ensure_array_like(selectedUsage());
							for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
								let item = each_array_1[$$index];
								$$renderer.push(`<div class="usage-day svelte-1tidejl" aria-hidden="true"><div class="bar-space svelte-1tidejl">`);
								if (item.kwh === null) $$renderer.push(`<!--[0--><span class="no-reading svelte-1tidejl">—</span>`);
								else $$renderer.push(`<!--[-1--><span${attr_class("usage-bar svelte-1tidejl", void 0, { "partial": item.partial })}${attr_style("height:" + barHeight(item.kwh) + "%")}></span>`);
								$$renderer.push(`<!--]--></div> <span class="day-label svelte-1tidejl">${escape_html(dayLabel(item.period))}</span></div>`);
							}
							$$renderer.push(`<!--]--></div> `);
							if (selectedUsage().some((item) => item.partial)) $$renderer.push(`<!--[0--><p class="usage-note svelte-1tidejl">Some days have partial reading coverage.</p>`);
							else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						} else $$renderer.push(`<!--[-1--><p class="usage-empty svelte-1tidejl">No usage readings are available for this period.</p>`);
						$$renderer.push(`<!--]--></section>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <section class="energy-card svelte-1tidejl" aria-label="Available energy and account balance"><p class="energy-label svelte-1tidejl">Available energy</p> <strong class="energy-value svelte-1tidejl">${escape_html(energy(balance?.units ?? null))}</strong> `);
					if (balance?.unitsSource === "provider") $$renderer.push(`<!--[0--><p class="energy-caption svelte-1tidejl">Remaining energy reported by your metering provider</p>`);
					else if (balance?.unitsSource === "derived_from_monetary_balance") $$renderer.push(`<!--[1--><p class="energy-caption svelte-1tidejl">Estimated equivalent of remaining credit</p>`);
					else $$renderer.push(`<!--[-1--><p class="energy-caption svelte-1tidejl">Remaining energy is unavailable</p>`);
					$$renderer.push(`<!--]--> `);
					if (balance?.unitsSource === "derived_from_monetary_balance" && rate(balance.tariff)) $$renderer.push(`<!--[0--><p class="energy-rate svelte-1tidejl">Based on ${escape_html(rate(balance.tariff))} per kWh</p>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <div class="balance-divider svelte-1tidejl"></div> <div class="balance-row svelte-1tidejl"><span class="svelte-1tidejl">Latest balance</span><strong class="svelte-1tidejl">${escape_html(money(balance?.amount ?? null))}</strong></div> `);
					if (balance) $$renderer.push(`<!--[0--><p class="updated svelte-1tidejl">Updated ${escape_html(timestamp(balance.retrievedAt))}${escape_html(balance.sourceAvailable ? "" : " · Last available balance")}</p>`);
					else $$renderer.push(`<!--[-1--><p class="updated svelte-1tidejl">Latest balance unavailable</p>`);
					$$renderer.push(`<!--]--></section> `);
					if (summary?.openOrder) {
						$$renderer.push("<!--[0-->");
						const order = summary.openOrder;
						$$renderer.push(`<div class="open-order svelte-1tidejl"><div><strong>${escape_html(naira(order.amountKobo))}</strong><p class="svelte-1tidejl">${escape_html(purchaseStates[order.state])}</p></div> <a class="primary svelte-1tidejl"${attr("href", "/?order=" + encodeURIComponent(order.id))}>${escape_html(awaitingCustomer(order) ? "Resume top-up" : "Track payment")} `);
						Arrow_right($$renderer, {
							size: 16,
							"aria-hidden": "true"
						});
						$$renderer.push(`<!----></a></div>`);
					} else if (purchasesAvailable) {
						$$renderer.push(`<!--[1--><div class="actions svelte-1tidejl"><a class="primary svelte-1tidejl"${attr("href", "/?tab=purchase&meter=" + number)}>Buy credit `);
						Arrow_right($$renderer, {
							size: 16,
							"aria-hidden": "true"
						});
						$$renderer.push(`<!----></a> `);
						if (summary?.lastPurchase) $$renderer.push(`<!--[0--><a${attr("href", "/?tab=purchase&meter=" + number + "&repeat=" + encodeURIComponent(summary.lastPurchase.id))}>Buy again</a>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div class="actions meter-detail svelte-1tidejl"><a${attr("href", "/?tab=reports&report=usage&meter=" + number)}>View usage</a> <a${attr("href", "/?tab=meters&meter=" + number + "#meter-details")}${attr("aria-current", selected === meter.digitalNumber ? "location" : void 0)}>View meter details</a></div></article>`);
			}
		} else $$renderer.push(`<!--[!--><p class="svelte-1tidejl">Your assigned meters will appear here.</p>`);
		$$renderer.push(`<!--]--></div> <a class="add svelte-1tidejl" href="/?tab=settings#add-meter">Add another meter</a>`);
	});
}
// src/lib/PurchaseAmount.svelte
function PurchaseAmount($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { action, initialAmount, tariffKobo } = $$props;
		let amount = run(() => initialAmount ? Number(initialAmount) : void 0);
		const presets = [
			5e3,
			7e3,
			1e4
		];
		$$renderer.push(`<form method="POST"${attr("action", action)} class="svelte-3ey75k"><label for="amount" class="svelte-3ey75k">Amount to spend (₦)</label> <input id="amount" name="amount" type="number" min="0.01" max="21474836.47" step="0.01" inputmode="decimal" placeholder="Enter amount" required=""${attr("value", amount)} class="svelte-3ey75k"/> <div class="presets svelte-3ey75k"><!--[-->`);
		const each_array = ensure_array_like(presets);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let preset = each_array[$$index];
			$$renderer.push(`<button type="button"${attr("aria-pressed", amount === preset)} class="svelte-3ey75k">${escape_html(naira(preset * 100).replace(/\.00$/, ""))}</button>`);
		}
		$$renderer.push(`<!--]--></div> <p aria-live="polite" class="svelte-3ey75k">`);
		if (amount && amount > 0) $$renderer.push(`<!--[0--><strong>${escape_html(units(Math.round(amount * 100), tariffKobo))} kWh estimated</strong> ·`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> ${escape_html(naira(tariffKobo))}/kWh</p> <button type="submit" class="primary svelte-3ey75k">Review top-up `);
		Arrow_right($$renderer, {
			size: 17,
			"aria-hidden": "true"
		});
		$$renderer.push(`<!----></button></form>`);
	});
}
// src/lib/PurchaseHistory.svelte
function PurchaseHistory($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { filters, history, meters } = $$props;
		function historyLink(page) {
			const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
			params.set("tab", "history");
			if (page > 1) params.set("page", String(page));
			return "/?" + params;
		}
		$$renderer.push(`<form method="GET" action="/" class="filters svelte-103bjmo"><input type="hidden" name="tab" value="history" class="svelte-103bjmo"/> <label class="reference svelte-103bjmo">Purchase reference <input type="search" name="reference"${attr("value", filters.reference)} maxlength="120" placeholder="Search by reference" class="svelte-103bjmo"/></label> <div class="control svelte-103bjmo"><label for="history-meter" class="svelte-103bjmo">Meter</label> `);
		$$renderer.select({
			id: "history-meter",
			name: "meter",
			value: filters.meter,
			class: ""
		}, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`All meters`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array = ensure_array_like(meters);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let meter = each_array[$$index];
				$$renderer.option({ value: meter.digitalNumber }, ($$renderer) => {
					$$renderer.push(`${escape_html(meterLabel(meters, meter.digitalNumber))}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		}, "svelte-103bjmo");
		$$renderer.push(`</div> <div class="control svelte-103bjmo"><label for="history-status" class="svelte-103bjmo">Status</label> `);
		$$renderer.select({
			id: "history-status",
			name: "status",
			value: filters.status,
			class: ""
		}, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`All statuses`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array_1 = ensure_array_like(Object.entries(historyStatuses));
			for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
				let [value, label] = each_array_1[$$index_1];
				$$renderer.option({ value }, ($$renderer) => {
					$$renderer.push(`${escape_html(label)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		}, "svelte-103bjmo");
		$$renderer.push(`</div> <label class="svelte-103bjmo">From <input type="date" name="from"${attr("value", filters.from)} class="svelte-103bjmo"/></label> <label class="svelte-103bjmo">To <input type="date" name="to"${attr("value", filters.to)} class="svelte-103bjmo"/></label> <div class="actions svelte-103bjmo"><button type="submit" class="svelte-103bjmo">Apply filters</button> `);
		if (Object.values(filters).some(Boolean)) $$renderer.push(`<!--[0--><a href="/?tab=history" class="svelte-103bjmo">Clear filters</a>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></form> `);
		if (history) {
			$$renderer.push(`<!--[0--><div class="history-list svelte-103bjmo">`);
			const each_array_2 = ensure_array_like(history.orders);
			if (each_array_2.length !== 0) {
				$$renderer.push("<!--[-->");
				for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
					let order = each_array_2[$$index_2];
					const id = encodeURIComponent(order.id);
					$$renderer.push(`<article class="svelte-103bjmo"><div class="summary svelte-103bjmo"><div><h2 class="svelte-103bjmo">${escape_html(naira(order.amountKobo))} <span${attr_class("svelte-103bjmo", void 0, { "credited": order.state === "credited" })}>${escape_html(purchaseStates[order.state])}</span></h2> <p class="svelte-103bjmo">Meter ${escape_html(meterLabel(meters, order.digitalNumber))} · ${escape_html(timestamp(order.createdAt))}</p> <p class="reference-text svelte-103bjmo">${escape_html(order.reference)}</p></div> <a class="details svelte-103bjmo"${attr("href", "/?order=" + id)}>View purchase `);
					Arrow_right($$renderer, {
						size: 16,
						"aria-hidden": "true"
					});
					$$renderer.push(`<!----></a></div> <div class="actions purchase-links svelte-103bjmo">`);
					if (order.state === "credited") {
						$$renderer.push(`<!--[0--><a${attr("href", "/download/orders/" + id + "/receipt")} class="svelte-103bjmo">`);
						Download($$renderer, {
							size: 17,
							"aria-hidden": "true"
						});
						$$renderer.push(`<!----> Download receipt</a>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <a${attr("href", "/?tab=support&purchase=" + id)} class="svelte-103bjmo">Get help with this purchase</a></div></article>`);
				}
			} else $$renderer.push(`<!--[!--><p class="empty svelte-103bjmo">${escape_html(Object.values(filters).some(Boolean) ? "No purchases match these filters." : "No purchases on this page.")}</p>`);
			$$renderer.push(`<!--]--></div> `);
			if (history.page > 1 || history.hasMore) {
				$$renderer.push(`<!--[0--><nav class="pagination svelte-103bjmo" aria-label="Purchase history pages">`);
				if (history.page > 1) {
					$$renderer.push(`<!--[0--><a${attr("href", historyLink(history.page - 1))} class="svelte-103bjmo">`);
					Arrow_left($$renderer, {
						size: 16,
						"aria-hidden": "true"
					});
					$$renderer.push(`<!----> Previous</a>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <span>Page ${escape_html(history.page)}</span> `);
				if (history.hasMore) {
					$$renderer.push(`<!--[0--><a${attr("href", historyLink(history.page + 1))} class="svelte-103bjmo">Next `);
					Arrow_right($$renderer, {
						size: 16,
						"aria-hidden": "true"
					});
					$$renderer.push(`<!----></a>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></nav>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/CustomerInbox.svelte
function CustomerInbox($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { inbox, view, unread } = $$props;
		const unreadUrl = "/?tab=notifications";
		const allUrl = unreadUrl + "&view=all";
		let readAction = derived(() => "?/readNotice&tab=notifications" + (view === "all" ? "&view=all" : ""));
		$$renderer.push(`<div class="controls svelte-xz24n7"><nav aria-label="Notification filters" class="svelte-xz24n7"><a${attr("href", unreadUrl)}${attr("aria-current", view === "unread" ? "page" : void 0)} class="svelte-xz24n7">Unread</a> <a${attr("href", allUrl)}${attr("aria-current", view === "all" ? "page" : void 0)} class="svelte-xz24n7">All</a></nav> `);
		if ((unread ?? 0) > 0 || inbox.notices.some((item) => !item.read_at)) $$renderer.push(`<!--[0--><form method="POST"${attr("action", readAction())} class="svelte-xz24n7"><button type="submit" name="all" value="1" class="svelte-xz24n7">Mark all as read</button></form>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> <div class="notice-list svelte-xz24n7">`);
		const each_array = ensure_array_like(inbox.notices);
		if (each_array.length !== 0) {
			$$renderer.push("<!--[-->");
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let item = each_array[$$index];
				$$renderer.push(`<article${attr_class("svelte-xz24n7", void 0, { "unread": !item.read_at })}><div class="notice-header svelte-xz24n7"><h2 class="svelte-xz24n7">${escape_html(item.title)}`);
				if (!item.read_at) $$renderer.push(`<!--[0--><span class="unread-label svelte-xz24n7">Unread</span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></h2> <small class="svelte-xz24n7">${escape_html(timestamp(item.created_at))}</small></div> <p class="svelte-xz24n7">${escape_html(item.message)}</p> <div class="actions svelte-xz24n7">`);
				if (!item.read_at) {
					$$renderer.push(`<!--[0--><form method="POST"${attr("action", readAction())} class="svelte-xz24n7"><input type="hidden" name="id"${attr("value", item.id)}/> `);
					if (item.href && item.href !== unreadUrl) $$renderer.push(`<!--[0--><button class="open svelte-xz24n7" type="submit" name="open" value="1">View details</button>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <button type="submit" class="svelte-xz24n7">Mark as read</button></form>`);
				} else if (item.href && item.href !== unreadUrl) $$renderer.push(`<!--[1--><a${attr("href", item.href)}>View details</a>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div></article>`);
			}
		} else $$renderer.push(`<!--[!--><p class="empty svelte-xz24n7">${escape_html(view === "unread" ? "You’re all caught up." : "You have no notifications yet.")}</p>`);
		$$renderer.push(`<!--]--></div>`);
	});
}
// src/lib/PdfActions.svelte
function PdfActions($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { path, query = new URLSearchParams(), label } = $$props;
		function documentUrl(print) {
			const params = new URLSearchParams(query);
			if (print) params.set("print", "1");
			return path + (params.size ? "?" + params.toString() : "");
		}
		$$renderer.push(`<div class="pdf-actions svelte-aedkze"><a${attr("href", documentUrl(true))} target="_blank" rel="noopener"${attr("aria-label", "Open " + label + " PDF for printing")} class="svelte-aedkze">Print PDF</a> <a${attr("href", documentUrl(false))}${attr("aria-label", "Download " + label + " PDF")} class="svelte-aedkze">Download PDF</a></div>`);
	});
}
// src/lib/CustomerWorkspace.svelte
function CustomerWorkspace($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { tab, report, receipts, meters, selected, activity, inbox, cases, thread, supportOrder, from, to, group, addMeterInput } = $$props;
		const money = (value) => value === null ? "Unavailable" : naira(Math.round(value * 100));
		let meter = derived(() => meters.find((item) => item.digitalNumber === selected));
		let activeMeters = derived(() => meters.filter((item) => item.active));
		let alertsMeter = derived(() => activeMeters().find((item) => item.digitalNumber === selected) ?? activeMeters()[0]);
		let displayFrom = derived(() => from || activity?.range?.from || receipts?.range.from || "");
		let displayTo = derived(() => to || activity?.range?.to || receipts?.range.to || "");
		let dates = derived(() => new URLSearchParams({
			...displayFrom() ? { from: displayFrom() } : {},
			...displayTo() ? { to: displayTo() } : {}
		}));
		function reportUrl(view) {
			const params = new URLSearchParams(dates());
			params.set("tab", "reports");
			params.set("report", view);
			if (selected) params.set("meter", selected);
			if (group !== "day") params.set("group", group);
			return "/?" + params.toString();
		}
		let activityPath = derived(() => meter() ? "/download/meters/" + encodeURIComponent(meter().digitalNumber) + "/activity" : "");
		let usageQuery = derived(() => new URLSearchParams({
			...Object.fromEntries(dates()),
			report: "usage",
			group
		}));
		const grouping = {
			day: "Daily",
			week: "Weekly",
			month: "Monthly"
		};
		const submitSelection = (event) => event.currentTarget.form?.requestSubmit();
		if (tab === "reports") {
			$$renderer.push(`<!--[0--><nav class="report-tabs svelte-7a1ob4" aria-label="Reports and receipts"><!--[-->`);
			const each_array = ensure_array_like(reportViews);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let view = each_array[$$index];
				$$renderer.push(`<a${attr("href", reportUrl(view.key))}${attr("aria-current", view.key === report ? "page" : void 0)} class="svelte-7a1ob4">${escape_html(view.label)}</a>`);
			}
			$$renderer.push(`<!--]--></nav>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (tab === "meters" || tab === "reports") {
			$$renderer.push(`<!--[0--><section class="panel svelte-7a1ob4"><h2 class="svelte-7a1ob4">${escape_html(tab === "meters" ? "Meter dashboard" : "Filters")}</h2> `);
			if (meters.length) {
				$$renderer.push(`<!--[0--><form method="GET"${attr("action", tab === "meters" ? "/#meter-details" : "/#meter-activity")} class="row svelte-7a1ob4"><input type="hidden" name="tab"${attr("value", tab)} class="svelte-7a1ob4"/> `);
				if (tab === "reports") $$renderer.push(`<!--[0--><input type="hidden" name="report"${attr("value", report)} class="svelte-7a1ob4"/>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div class="control svelte-7a1ob4"><label for="activity-meter" class="svelte-7a1ob4">Meter</label> `);
				$$renderer.select({
					id: "activity-meter",
					name: "meter",
					value: selected ?? "",
					onchange: tab === "meters" ? submitSelection : void 0,
					class: ""
				}, ($$renderer) => {
					$$renderer.push(`<!--[-->`);
					const each_array_1 = ensure_array_like(meters);
					for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
						let item = each_array_1[$$index_1];
						$$renderer.option({ value: item.digitalNumber }, ($$renderer) => {
							$$renderer.push(`${escape_html(meterLabel(meters, item.digitalNumber))}${escape_html(item.active ? "" : " · ended")}`);
						});
					}
					$$renderer.push(`<!--]-->`);
				}, "svelte-7a1ob4");
				$$renderer.push(`</div> `);
				if (tab === "meters") $$renderer.push(`<!--[0--><noscript><button type="submit" class="svelte-7a1ob4">Show meter</button></noscript>`);
				else {
					$$renderer.push(`<!--[-1--><label class="svelte-7a1ob4">From<input type="date" name="from"${attr("value", displayFrom())} class="svelte-7a1ob4"/></label> <label class="svelte-7a1ob4">To<input type="date" name="to"${attr("value", displayTo())} class="svelte-7a1ob4"/></label> `);
					if (report === "usage") {
						$$renderer.push(`<!--[0--><div class="control svelte-7a1ob4"><label for="usage-group" class="svelte-7a1ob4">Group by</label> `);
						$$renderer.select({
							id: "usage-group",
							name: "group",
							value: group,
							class: ""
						}, ($$renderer) => {
							$$renderer.option({ value: "day" }, ($$renderer) => {
								$$renderer.push(`Day`);
							});
							$$renderer.option({ value: "week" }, ($$renderer) => {
								$$renderer.push(`Week`);
							});
							$$renderer.option({ value: "month" }, ($$renderer) => {
								$$renderer.push(`Month`);
							});
						}, "svelte-7a1ob4");
						$$renderer.push(`</div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <button type="submit" class="svelte-7a1ob4">Apply filters</button>`);
				}
				$$renderer.push(`<!--]--></form>`);
			} else $$renderer.push(`<!--[-1--><p class="svelte-7a1ob4">Your assigned meters will appear here.</p>`);
			$$renderer.push(`<!--]--></section> `);
			if (activity && meter()) {
				$$renderer.push("<!--[0-->");
				if (tab === "meters") {
					$$renderer.push(`<!--[0--><section class="panel svelte-7a1ob4"><h2 class="svelte-7a1ob4">Metering profile</h2> <dl class="profile svelte-7a1ob4"><div><dt class="svelte-7a1ob4">Account name</dt><dd class="svelte-7a1ob4">${escape_html(meter().customerName)}</dd></div> <div><dt class="svelte-7a1ob4">Issued meter number</dt><dd class="svelte-7a1ob4">${escape_html(meter().digitalNumber)}</dd></div></dl> `);
					if (meter().occupancyTo) $$renderer.push(`<!--[0--><p class="svelte-7a1ob4">Assignment ended ${escape_html(timestamp(meter().occupancyTo))}.</p>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> `);
					if (activity.balance) {
						$$renderer.push("<!--[0-->");
						const balance = activity.balance;
						$$renderer.push(`<dl class="cards svelte-7a1ob4"><div class="svelte-7a1ob4"><dt class="svelte-7a1ob4">Latest balance</dt><dd class="svelte-7a1ob4">${escape_html(money(balance.amount))}</dd></div> <div class="svelte-7a1ob4"><dt class="svelte-7a1ob4">${escape_html(balance.unitsSource === "provider" ? "Remaining electricity" : "Estimated electricity remaining")}</dt> <dd class="svelte-7a1ob4">${escape_html(balance.units === null ? "Unavailable" : balance.units.toLocaleString("en-NG") + " kWh")}</dd></div> <div class="svelte-7a1ob4"><dt class="svelte-7a1ob4">Tariff</dt><dd class="svelte-7a1ob4">${escape_html(balance.tariff === null ? "Unavailable" : money(balance.tariff) + "/kWh")}</dd></div> <div class="svelte-7a1ob4"><dt class="svelte-7a1ob4">Latest top-up in the retrieved ledger</dt><dd class="svelte-7a1ob4">${escape_html(activity.lastTopUp ? money(activity.lastTopUp.amount) : "Unavailable")}</dd> `);
						if (activity.lastTopUp) $$renderer.push(`<!--[0--><small class="svelte-7a1ob4">${escape_html(timestamp(activity.lastTopUp.timestamp))}</small>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div></dl> <p class="svelte-7a1ob4">Balance retrieved ${escape_html(timestamp(balance.retrievedAt))}${escape_html(balance.sourceAvailable === false ? " · latest available balance" : "")}</p>`);
					} else if (meter().active) $$renderer.push(`<!--[1--><p class="svelte-7a1ob4">The current balance is unavailable.</p>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <p class="svelte-7a1ob4">Latest reading ${escape_html(activity.latestReading ? timestamp(activity.latestReading) : "unavailable")}.</p> <div class="line svelte-7a1ob4">`);
					if (meter().active) $$renderer.push(`<!--[0--><a${attr("href", "/?tab=purchase&meter=" + encodeURIComponent(meter().digitalNumber))}>Buy credit for this meter</a> <a${attr("href", "/?tab=settings&meter=" + encodeURIComponent(meter().digitalNumber) + "#low-balance")}>Manage low-balance alert</a>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <a${attr("href", "/?tab=support&meter=" + encodeURIComponent(meter().digitalNumber))}>Get support for this meter</a></div></section>`);
				} else if (report === "usage") {
					$$renderer.push(`<!--[1--><section class="panel svelte-7a1ob4" id="meter-activity"><div class="panel-heading svelte-7a1ob4"><h2 class="svelte-7a1ob4">Recorded consumption</h2> `);
					PdfActions($$renderer, {
						path: activityPath(),
						query: usageQuery(),
						label: "usage report"
					});
					$$renderer.push(`<!----></div> <p class="svelte-7a1ob4">${escape_html(grouping[group] ?? "Daily")} · Meter ${escape_html(meterLabel(meters, meter().digitalNumber))} · ${escape_html(displayFrom())} to ${escape_html(displayTo())}</p> <p class="svelte-7a1ob4">Latest reading ${escape_html(activity.latestReading ? timestamp(activity.latestReading) : "unavailable")}.</p> <p class="svelte-7a1ob4">Periods with missing readings may include only part of your usage. Weeks start on Monday.</p> `);
					if (activity.usage.length) {
						$$renderer.push(`<!--[0--><div class="table svelte-7a1ob4"><table class="svelte-7a1ob4"><thead><tr><th class="svelte-7a1ob4">Period</th><th class="svelte-7a1ob4">Recorded kWh</th><th class="svelte-7a1ob4">Readings</th><th class="svelte-7a1ob4">Coverage</th></tr></thead><tbody><!--[-->`);
						const each_array_2 = ensure_array_like(activity.usage);
						for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
							let item = each_array_2[$$index_2];
							$$renderer.push(`<tr><td class="svelte-7a1ob4">${escape_html(item.period)}</td><td class="svelte-7a1ob4">${escape_html(item.kwh ?? "—")}</td><td class="svelte-7a1ob4">${escape_html(item.readings)}</td><td class="svelte-7a1ob4">${escape_html(item.readings === 0 ? "No readings" : item.partial ? "Partial" : "Recorded")}</td></tr>`);
						}
						$$renderer.push(`<!--]--></tbody></table></div>`);
					} else $$renderer.push(`<!--[-1--><p class="svelte-7a1ob4">Meter readings are unavailable for this period.</p>`);
					$$renderer.push(`<!--]--></section>`);
				} else {
					$$renderer.push(`<!--[-1--><section class="panel svelte-7a1ob4" id="meter-activity"><div class="panel-heading svelte-7a1ob4"><h2 class="svelte-7a1ob4">Meter statement</h2> `);
					PdfActions($$renderer, {
						path: activityPath(),
						query: dates(),
						label: "meter statement"
					});
					$$renderer.push(`<!----></div> <p class="svelte-7a1ob4">Meter ${escape_html(meterLabel(meters, meter().digitalNumber))} · ${escape_html(displayFrom())} to ${escape_html(displayTo())}</p> `);
					if (activity.statementStatus === "last_available") $$renderer.push(`<!--[0--><p class="svelte-7a1ob4">Showing the most recently available account data.</p>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> `);
					if (activity.statement.length) {
						$$renderer.push(`<!--[0--><div class="table svelte-7a1ob4"><table class="svelte-7a1ob4"><thead><tr><th class="svelte-7a1ob4">Date</th><th class="svelte-7a1ob4">Entry</th><th class="svelte-7a1ob4">Purchase reference</th><th class="svelte-7a1ob4">Amount</th><th class="svelte-7a1ob4">Running balance</th></tr></thead><tbody><!--[-->`);
						const each_array_3 = ensure_array_like(activity.statement);
						for (let index = 0, $$length = each_array_3.length; index < $$length; index++) {
							let row = each_array_3[index];
							$$renderer.push(`<tr><td class="svelte-7a1ob4">${escape_html(timestamp(row.timestamp))}</td><td class="svelte-7a1ob4">${escape_html(row.description)}</td><td class="svelte-7a1ob4">${escape_html(row.purchaseReference ?? "—")}</td><td class="svelte-7a1ob4">${escape_html(money(row.amount))}</td><td class="svelte-7a1ob4">${escape_html(money(row.accountBalance))}</td></tr>`);
						}
						$$renderer.push(`<!--]--></tbody></table></div>`);
					} else if (activity.statementStatus === "unavailable") $$renderer.push(`<!--[1--><p class="svelte-7a1ob4">Account transactions are temporarily unavailable.</p>`);
					else $$renderer.push(`<!--[-1--><p class="svelte-7a1ob4">No available statement entries in this period.</p>`);
					$$renderer.push(`<!--]--></section>`);
				}
				$$renderer.push(`<!--]-->`);
			} else if (report === "receipts" && receipts && meter()) {
				$$renderer.push(`<!--[1--><section class="panel svelte-7a1ob4" id="meter-activity"><h2 class="svelte-7a1ob4">Purchase receipts</h2> <p class="svelte-7a1ob4">Meter ${escape_html(meterLabel(meters, meter().digitalNumber))} · ${escape_html(displayFrom())} to ${escape_html(displayTo())}</p> `);
				const each_array_4 = ensure_array_like(receipts.orders);
				if (each_array_4.length !== 0) {
					$$renderer.push("<!--[-->");
					for (let $$index_4 = 0, $$length = each_array_4.length; $$index_4 < $$length; $$index_4++) {
						let order = each_array_4[$$index_4];
						$$renderer.push(`<article class="entry svelte-7a1ob4"><div class="panel-heading svelte-7a1ob4"><strong>${escape_html(naira(order.amountKobo))}</strong> <small class="svelte-7a1ob4">${escape_html(timestamp(order.creditedAt ?? order.createdAt))}</small></div> <a${attr("href", "/?order=" + order.id)}>${escape_html(order.reference)}</a> `);
						PdfActions($$renderer, {
							path: "/download/orders/" + order.id + "/receipt",
							label: "receipt " + order.reference
						});
						$$renderer.push(`<!----></article>`);
					}
				} else $$renderer.push(`<!--[!--><p class="svelte-7a1ob4">No completed purchases for this meter and period.</p>`);
				$$renderer.push(`<!--]--></section>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		} else if (tab === "settings") {
			$$renderer.push(`<!--[1--><section class="panel svelte-7a1ob4" id="add-meter"><h2 class="svelte-7a1ob4">Add another meter</h2> <form method="POST" action="?/addMeter&amp;tab=settings#add-meter" class="row svelte-7a1ob4"><label class="svelte-7a1ob4">Issued meter number<input name="digitalNumber" maxlength="32"${attr("value", addMeterInput ?? "")} placeholder="Enter the full number" required="" class="svelte-7a1ob4"/></label> <button type="submit" class="svelte-7a1ob4">Add meter</button></form></section> `);
			if (inbox) $$renderer.push(`<!--[0--><section class="panel svelte-7a1ob4"><h2 class="svelte-7a1ob4">Email preferences</h2> <p class="svelte-7a1ob4">We send purchase receipts and support replies to your registered email.</p> <form method="POST" action="?/preferences&amp;tab=settings" class="stack svelte-7a1ob4"><label class="check svelte-7a1ob4"><input type="checkbox" name="optionalEmail"${attr("checked", inbox.preferences.optional_email, true)} class="svelte-7a1ob4"/>Email me about low balances, reading delays and site notices</label> <label class="check svelte-7a1ob4"><input type="checkbox" name="monthlySummary"${attr("checked", inbox.preferences.monthly_summary, true)} class="svelte-7a1ob4"/>Send me a monthly usage summary</label> <button type="submit" class="svelte-7a1ob4">Save email preferences</button></form></section>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (alertsMeter()) {
				$$renderer.push(`<!--[0--><section class="panel svelte-7a1ob4" id="low-balance"><h2 class="svelte-7a1ob4">Low-balance alert</h2> <form method="GET" action="/#low-balance" class="row svelte-7a1ob4"><input type="hidden" name="tab" value="settings" class="svelte-7a1ob4"/> <div class="control svelte-7a1ob4"><label for="alert-meter" class="svelte-7a1ob4">Meter</label> `);
				$$renderer.select({
					id: "alert-meter",
					name: "meter",
					value: alertsMeter().digitalNumber,
					onchange: submitSelection,
					class: ""
				}, ($$renderer) => {
					$$renderer.push(`<!--[-->`);
					const each_array_5 = ensure_array_like(activeMeters());
					for (let $$index_5 = 0, $$length = each_array_5.length; $$index_5 < $$length; $$index_5++) {
						let item = each_array_5[$$index_5];
						$$renderer.option({ value: item.digitalNumber }, ($$renderer) => {
							$$renderer.push(`${escape_html(meterLabel(meters, item.digitalNumber))}`);
						});
					}
					$$renderer.push(`<!--]-->`);
				}, "svelte-7a1ob4");
				$$renderer.push(`</div> <noscript><button type="submit" class="svelte-7a1ob4">Show alert settings</button></noscript></form> <!---->`);
				$$renderer.push(`<form method="POST"${attr("action", "?/threshold&tab=settings&meter=" + encodeURIComponent(alertsMeter().digitalNumber) + "#low-balance")} class="row svelte-7a1ob4"><input type="hidden" name="digitalNumber"${attr("value", alertsMeter().digitalNumber)} class="svelte-7a1ob4"/> <label class="svelte-7a1ob4">Alert amount (₦)<input name="threshold" type="number" min="1" max="21474836.47" step=".01" aria-describedby="threshold-help"${attr("value", alertsMeter().lowBalanceKobo == null ? "" : alertsMeter().lowBalanceKobo / 100)} class="svelte-7a1ob4"/></label> <button type="submit" class="svelte-7a1ob4">Save threshold</button></form>`);
				$$renderer.push(`<!----> <p id="threshold-help" class="svelte-7a1ob4">Leave the amount blank to turn off the alert for this meter.</p></section>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <section class="panel svelte-7a1ob4" id="notifications"><h2 class="svelte-7a1ob4">Notifications</h2> <a href="/?tab=notifications">Open your notification inbox</a></section>`);
		} else if (tab === "support") {
			$$renderer.push(`<!--[2--><section class="panel svelte-7a1ob4"><h2 class="svelte-7a1ob4">Support cases</h2> `);
			const each_array_6 = ensure_array_like(cases);
			if (each_array_6.length !== 0) {
				$$renderer.push("<!--[-->");
				for (let $$index_6 = 0, $$length = each_array_6.length; $$index_6 < $$length; $$index_6++) {
					let item = each_array_6[$$index_6];
					$$renderer.push(`<div class="line svelte-7a1ob4"><a${attr("href", "/?tab=support&case=" + item.id)}>${escape_html(item.subject)}</a><span>${escape_html(meterLabel(meters, item.digital_number))} · ${escape_html(caseStatus[item.status])}</span></div>`);
				}
			} else $$renderer.push(`<!--[!--><p class="svelte-7a1ob4">You have no support cases yet.</p>`);
			$$renderer.push(`<!--]--></section> `);
			if (thread) {
				$$renderer.push(`<!--[0--><section class="panel svelte-7a1ob4"><div class="line svelte-7a1ob4"><h2 class="svelte-7a1ob4">${escape_html(thread.case.subject)}</h2><span>${escape_html(caseStatus[thread.case.status])}</span></div> <!--[-->`);
				const each_array_7 = ensure_array_like(thread.messages);
				for (let $$index_7 = 0, $$length = each_array_7.length; $$index_7 < $$length; $$index_7++) {
					let entry = each_array_7[$$index_7];
					$$renderer.push(`<article class="entry svelte-7a1ob4"><strong>${escape_html(entry.from_staff ? "MicroAccess" : "You")}</strong><small class="svelte-7a1ob4">${escape_html(timestamp(entry.created_at))}</small> <p class="svelte-7a1ob4">${escape_html(entry.message)}</p> `);
					if (entry.file_type) $$renderer.push(`<!--[0--><a${attr("href", "/download/cases/" + thread.case.id + "/files/" + entry.id)}>Download attachment</a>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></article>`);
				}
				$$renderer.push(`<!--]--> `);
				if (thread.case.status !== "resolved") $$renderer.push(`<!--[0--><form method="POST" enctype="multipart/form-data"${attr("action", "?/supportReply&tab=support&case=" + thread.case.id)} class="stack svelte-7a1ob4"><input type="hidden" name="caseId"${attr("value", thread.case.id)} class="svelte-7a1ob4"/> <label class="svelte-7a1ob4">Reply<textarea name="message" rows="3" minlength="3" maxlength="2000" required="" class="svelte-7a1ob4"></textarea></label> <label class="svelte-7a1ob4">Receipt or photo (optional)<input type="file" name="file" accept="application/pdf,image/png,image/jpeg" class="svelte-7a1ob4"/></label> <button type="submit" class="svelte-7a1ob4">Send reply</button></form>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></section>`);
			} else if (meters.length) {
				$$renderer.push(`<!--[1--><section class="panel svelte-7a1ob4"><h2 class="svelte-7a1ob4">Open a support case</h2> <form method="POST" enctype="multipart/form-data"${attr("action", "?/support&tab=support" + (supportOrder ? "&purchase=" + encodeURIComponent(supportOrder.id) : ""))} class="stack svelte-7a1ob4">`);
				if (supportOrder) $$renderer.push(`<!--[0--><p class="svelte-7a1ob4">Purchase ${escape_html(supportOrder.reference)} · Meter ${escape_html(meterLabel(meters, supportOrder.digitalNumber))}</p> <input type="hidden" name="orderId"${attr("value", supportOrder.id)} class="svelte-7a1ob4"/><input type="hidden" name="digitalNumber"${attr("value", supportOrder.digitalNumber)} class="svelte-7a1ob4"/>`);
				else {
					$$renderer.push(`<!--[-1--><label class="svelte-7a1ob4">Meter`);
					$$renderer.select({
						name: "digitalNumber",
						value: selected ?? meters[0].digitalNumber,
						class: ""
					}, ($$renderer) => {
						$$renderer.push(`<!--[-->`);
						const each_array_8 = ensure_array_like(meters);
						for (let $$index_8 = 0, $$length = each_array_8.length; $$index_8 < $$length; $$index_8++) {
							let item = each_array_8[$$index_8];
							$$renderer.option({ value: item.digitalNumber }, ($$renderer) => {
								$$renderer.push(`${escape_html(meterLabel(meters, item.digitalNumber))}`);
							});
						}
						$$renderer.push(`<!--]-->`);
					}, "svelte-7a1ob4");
					$$renderer.push(`</label>`);
				}
				$$renderer.push(`<!--]--> <label class="svelte-7a1ob4">Subject<input name="subject" minlength="3" maxlength="120" required="" class="svelte-7a1ob4"/></label> <label class="svelte-7a1ob4">What happened?<textarea name="message" rows="4" minlength="3" maxlength="2000" required="" class="svelte-7a1ob4"></textarea></label> <label class="svelte-7a1ob4">Receipt or photo (optional, up to 480 KB)<input type="file" name="file" accept="application/pdf,image/png,image/jpeg" class="svelte-7a1ob4"/></label> <button type="submit" class="svelte-7a1ob4">Open case</button></form></section>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/routes/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data, form } = $$props;
		const tabs = [
			{
				key: "meters",
				label: "Your meters"
			},
			{
				key: "purchase",
				label: "Buy credit"
			},
			{
				key: "history",
				label: "Purchase history"
			},
			{
				key: "reports",
				label: "Reports & receipts"
			},
			{
				key: "settings",
				label: "Settings"
			},
			{
				key: "support",
				label: "Support"
			}
		];
		const tabTitles = {
			meters: "Your meters",
			purchase: "Buy electricity credit",
			reports: "Reports & receipts",
			history: "Purchase history",
			notifications: "Notifications",
			settings: "Settings",
			support: "Support"
		};
		let title = derived(() => data.order ? "Track your purchase" : data.account ? tabTitles[data.tab] : "Buy electricity credit");
		head("1uha8ag", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>${escape_html(title())} | ${escape_html(data.branding.name)}</title>`);
			});
			$$renderer.push(`<meta name="robots" content="noindex"/>`);
		});
		$$renderer.push(`<a class="skip svelte-1uha8ag" href="#main-content">Skip to content</a> <header class="svelte-1uha8ag"><div class="bar svelte-1uha8ag"><a class="brand svelte-1uha8ag" href="/"${attr("aria-label", data.branding.name + " Smart Metering home")}>`);
		if (data.branding.customLogo || data.branding.name === "MicroAccess") $$renderer.push(`<!--[0--><img${attr("src", data.branding.customLogo ? "/branding-logo" : microaccess_login_logo_default)} alt="" width="178" height="55" class="svelte-1uha8ag" onerror="this.__e=event"/>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <span class="svelte-1uha8ag">${escape_html(data.branding.name === "MicroAccess" ? "" : data.branding.name + " · ")}Smart Metering</span></a> `);
		if (data.account) {
			$$renderer.push(`<!--[0--><div class="header-actions svelte-1uha8ag"><a class="bell svelte-1uha8ag" href="/?tab=notifications"${attr("aria-current", data.tab === "notifications" ? "page" : void 0)}${attr("aria-label", (data.unread ?? 0) > 0 ? "Notifications, " + data.unread + " unread" : "Notifications")}>`);
			Bell($$renderer, {
				size: 20,
				"aria-hidden": "true"
			});
			$$renderer.push(`<!----> `);
			if ((data.unread ?? 0) > 0) $$renderer.push(`<!--[0--><span class="badge svelte-1uha8ag">${escape_html(data.unread > 99 ? "99+" : data.unread)}</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></a> <form method="POST" action="?/signOut"><button type="submit" class="sign-out svelte-1uha8ag">Sign out</button></form></div>`);
		} else $$renderer.push(`<!--[-1--><a class="header-help svelte-1uha8ag" href="#help">Get help</a>`);
		$$renderer.push(`<!--]--></div></header> <main id="main-content"${attr_class("svelte-1uha8ag", void 0, { "welcome": !data.account })}>`);
		if (data.account) {
			$$renderer.push(`<!--[0--><nav class="account-nav svelte-1uha8ag" aria-label="Customer account"><!--[-->`);
			const each_array = ensure_array_like(tabs);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let tab = each_array[$$index];
				$$renderer.push(`<a${attr("href", "/?tab=" + tab.key + (tab.key === "reports" && data.selected ? "&meter=" + encodeURIComponent(data.selected) : ""))}${attr("aria-current", data.tab === tab.key ? "page" : void 0)} class="svelte-1uha8ag">${escape_html(tab.label)}</a>`);
			}
			$$renderer.push(`<!--]--></nav> <div class="heading svelte-1uha8ag"><h1 class="svelte-1uha8ag">${escape_html(title())}</h1></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (form?.saved) $$renderer.push(`<!--[0--><p class="notice success svelte-1uha8ag" role="status">${escape_html(form.saved)}</p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (data.error || data.account && form?.message) $$renderer.push(`<!--[0--><p class="notice error svelte-1uha8ag" role="alert">${escape_html(form?.message ?? data.error)}</p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (!data.account) {
			$$renderer.push("<!--[0-->");
			PortalSignIn($$renderer, {
				registration: data.registration,
				emailEnabled: data.availability.emailEnabled,
				supportEmail: data.supportEmail,
				returnTo: data.returnTo,
				form: form ?? null
			});
		} else if (data.order) {
			$$renderer.push("<!--[1-->");
			const order = data.order;
			$$renderer.push(`<div class="columns svelte-1uha8ag"><section class="card receipt svelte-1uha8ag"><a href="/?tab=history">Back to purchase history</a> <div${attr_class("notice svelte-1uha8ag", void 0, { "success": order.state === "credited" })} aria-live="polite">`);
			if (order.state === "credited") {
				$$renderer.push("<!--[0-->");
				Check($$renderer, {
					size: 18,
					"aria-hidden": "true"
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> ${escape_html(purchaseStates[order.state])}</div> <h2 class="svelte-1uha8ag">${escape_html(order.state === "credited" ? "Purchase receipt" : "Payment details")}</h2> <dl class="svelte-1uha8ag"><div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Account</dt><dd class="svelte-1uha8ag">${escape_html(order.customerName)}</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Issued meter number</dt><dd class="svelte-1uha8ag">${escape_html(order.digitalNumber)}</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Order reference</dt><dd class="svelte-1uha8ag">${escape_html(order.reference)}</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Purchase amount</dt><dd class="svelte-1uha8ag">${escape_html(naira(order.amountKobo))}</dd></div> `);
			if (order.transferReference) $$renderer.push(`<!--[0--><div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Bank transfer reference</dt><dd class="svelte-1uha8ag">${escape_html(order.transferReference)}</dd></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (order.paymentReportedAt) $$renderer.push(`<!--[0--><div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Transfer reported at</dt><dd class="svelte-1uha8ag">${escape_html(timestamp(order.paymentReportedAt))}</dd></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (order.paidAt) $$renderer.push(`<!--[0--><div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Payment confirmed at</dt><dd class="svelte-1uha8ag">${escape_html(timestamp(order.paidAt))}</dd></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (order.creditedAt) {
				$$renderer.push(`<!--[0--><div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Credit applied at</dt><dd class="svelte-1uha8ag">${escape_html(timestamp(order.creditedAt))}</dd></div> `);
				if (order.balanceAfter !== null) $$renderer.push(`<!--[0--><div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Balance after top-up</dt><dd class="svelte-1uha8ag">${escape_html(naira(Number(order.balanceAfter) * 100))}</dd></div>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></dl> `);
			if (order.instruction) $$renderer.push(`<!--[0--><p class="notice svelte-1uha8ag">${escape_html(order.instruction)}</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (order.refund?.bank_returned_at) $$renderer.push(`<!--[0--><p class="svelte-1uha8ag">Bank refund recorded.</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (order.refund?.reversed_at) $$renderer.push(`<!--[0--><p class="svelte-1uha8ag">Meter credit reversal confirmed.</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <div class="card-heading svelte-1uha8ag">`);
			if (order.state === "credited") {
				$$renderer.push("<!--[0-->");
				PdfActions($$renderer, {
					path: "/download/orders/" + order.id + "/receipt",
					label: "receipt"
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <a${attr("href", "/?tab=support&purchase=" + order.id)}>Get help with this purchase</a></div> `);
			if ((order.state === "awaiting_payment" || order.transferCorrection) && order.method === "manual_transfer") {
				$$renderer.push("<!--[0-->");
				if (order.bankAccount) {
					$$renderer.push(`<!--[0--><h2 class="svelte-1uha8ag">${escape_html(order.transferCorrection ? "Correct the transfer details" : "Send a bank transfer")}</h2> <dl class="svelte-1uha8ag"><div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Bank</dt><dd class="svelte-1uha8ag">${escape_html(order.bankAccount.bankName)}</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Account name</dt><dd class="svelte-1uha8ag">${escape_html(order.bankAccount.accountName)}</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Account number</dt><dd class="svelte-1uha8ag">${escape_html(order.bankAccount.accountNumber)}</dd></div></dl> `);
					if (order.transferCorrection) $$renderer.push(`<!--[0--><p class="svelte-1uha8ag">Use the details from the transfer you already made.</p>`);
					else $$renderer.push(`<!--[-1--><p class="svelte-1uha8ag">Transfer ${escape_html(naira(order.amountKobo))}, then enter the sender’s name and the reference shown on your bank receipt.</p>`);
					$$renderer.push(`<!--]--> <form class="form svelte-1uha8ag" method="POST"${attr("action", "?/reportPayment&order=" + encodeURIComponent(order.id))}><input type="hidden" name="id"${attr("value", order.id)} class="svelte-1uha8ag"/> <label for="payer-name" class="svelte-1uha8ag">Sender’s name</label> <input id="payer-name" name="payerName" maxlength="120" required=""${attr("value", form?.payerName ?? "")} class="svelte-1uha8ag"/> <label for="transfer-reference" class="svelte-1uha8ag">Bank transfer reference</label> <input id="transfer-reference" name="reference" maxlength="120" required=""${attr("value", form?.transferReference ?? "")} class="svelte-1uha8ag"/> <button class="primary svelte-1uha8ag" type="submit">${escape_html(order.transferCorrection ? "Send corrected details" : "Payment made")} `);
					Arrow_right($$renderer, {
						size: 17,
						"aria-hidden": "true"
					});
					$$renderer.push(`<!----></button></form>`);
				} else $$renderer.push(`<!--[-1--><p class="notice svelte-1uha8ag" role="status">The order is saved. Check here again once MicroAccess publishes the bank details.</p>`);
				$$renderer.push(`<!--]-->`);
			} else if (order.state === "awaiting_payment" && order.payUrl) {
				$$renderer.push(`<!--[1--><p class="svelte-1uha8ag">Paystack will show the bank transfer details. This page updates after payment is confirmed.</p> <a class="primary svelte-1uha8ag"${attr("href", order.payUrl)}>Continue to Paystack `);
				Arrow_right($$renderer, {
					size: 17,
					"aria-hidden": "true"
				});
				$$renderer.push(`<!----></a>`);
			} else if (order.state === "payment_reported") $$renderer.push(`<!--[2--><p class="svelte-1uha8ag">MicroAccess is checking your bank transfer. Return here or open the order from Purchase history for updates.</p>`);
			else if (order.state === "paid" || order.state === "posting" || order.state === "credit_review") $$renderer.push(`<!--[3--><p class="svelte-1uha8ag">We have received your payment. This order will update when the credit reaches your meter.</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></section> <section class="card svelte-1uha8ag"><h2 class="svelte-1uha8ag">${escape_html(order.state === "credited" ? "Energy equivalent" : "Estimated electricity")}</h2> <strong class="amount svelte-1uha8ag">${escape_html(units(order.amountKobo, order.tariffKobo))} kWh</strong> <p class="svelte-1uha8ag">At ${escape_html(naira(order.tariffKobo))} per kWh</p></section></div>`);
		} else if (data.tab === "history") {
			$$renderer.push("<!--[2-->");
			PurchaseHistory($$renderer, {
				filters: data.filters,
				history: data.history,
				meters: data.account.meters
			});
		} else if (data.tab === "notifications") {
			$$renderer.push("<!--[3-->");
			if (data.inbox) {
				$$renderer.push("<!--[0-->");
				CustomerInbox($$renderer, {
					inbox: data.inbox,
					unread: data.unread,
					view: data.inboxView
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		} else if (data.tab === "meters") {
			$$renderer.push("<!--[4-->");
			if (!data.account.purchasesAvailable) $$renderer.push(`<!--[0--><p class="notice inactive svelte-1uha8ag">Credit purchases are temporarily unavailable.</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			MeterOverview($$renderer, {
				meters: data.account.meters,
				overview: data.overview,
				activity: data.activity,
				usageMeter: data.usageMeter,
				selected: data.selected,
				purchasesAvailable: data.account.purchasesAvailable
			});
			$$renderer.push(`<!----> `);
			if (data.selected) {
				$$renderer.push(`<!--[0--><div id="meter-details">`);
				CustomerWorkspace($$renderer, {
					tab: data.tab,
					report: data.report,
					receipts: data.receipts,
					meters: data.account.meters,
					selected: data.selected,
					activity: data.activity,
					inbox: data.inbox,
					cases: data.cases,
					thread: data.thread,
					supportOrder: data.supportOrder,
					from: data.from,
					to: data.to,
					group: data.group
				});
				$$renderer.push(`<!----></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		} else if (data.tab !== "purchase") {
			$$renderer.push("<!--[5-->");
			CustomerWorkspace($$renderer, {
				tab: data.tab,
				report: data.report,
				receipts: data.receipts,
				meters: data.account.meters,
				selected: data.selected,
				activity: data.activity,
				inbox: data.inbox,
				cases: data.cases,
				thread: data.thread,
				supportOrder: data.supportOrder,
				from: data.from,
				to: data.to,
				group: data.group,
				addMeterInput: form?.meterNumber
			});
		} else if (data.requestedOrder) $$renderer.push(`<!--[6--><a href="/?tab=history">Back to purchase history</a>`);
		else {
			$$renderer.push(`<!--[-1--><div class="columns svelte-1uha8ag"><section class="card svelte-1uha8ag">`);
			if (data.meter && data.account.purchasesAvailable) {
				$$renderer.push("<!--[0-->");
				const meter = data.meter;
				const context = "&tab=purchase&meter=" + encodeURIComponent(meter.digitalNumber);
				if (form?.reviewAmount && form.reviewId && form.reviewMeter === meter.digitalNumber) {
					$$renderer.push(`<!--[0--><h2 class="svelte-1uha8ag">Review top-up</h2> <dl class="svelte-1uha8ag"><div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Meter</dt><dd class="svelte-1uha8ag">${escape_html(meterLabel(data.account.meters, meter.digitalNumber))}</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Account</dt><dd class="svelte-1uha8ag">${escape_html(meter.customerName)}</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Amount to transfer</dt><dd class="svelte-1uha8ag">${escape_html(naira(form.reviewAmount))}</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Estimated electricity</dt><dd class="svelte-1uha8ag">${escape_html(units(form.reviewAmount, meter.tariffKobo))} kWh</dd></div> <div class="svelte-1uha8ag"><dt class="svelte-1uha8ag">Energy price</dt><dd class="svelte-1uha8ag">${escape_html(naira(meter.tariffKobo))}/kWh</dd></div></dl> <form method="POST"${attr("action", "?/purchase" + context)} class="form svelte-1uha8ag"><input type="hidden" name="id"${attr("value", form.reviewId)} class="svelte-1uha8ag"/> <input type="hidden" name="digitalNumber"${attr("value", meter.digitalNumber)} class="svelte-1uha8ag"/> <input type="hidden" name="tariffKobo"${attr("value", meter.tariffKobo)} class="svelte-1uha8ag"/> <input type="hidden" name="amount"${attr("value", form.amount)} class="svelte-1uha8ag"/> <button class="primary svelte-1uha8ag" type="submit">`);
					Banknote($$renderer, {
						size: 18,
						"aria-hidden": "true"
					});
					$$renderer.push(`<!----> Continue to bank transfer</button></form> <form method="POST"${attr("action", "?/editPurchase" + context)}><input type="hidden" name="amount"${attr("value", form.amount)} class="svelte-1uha8ag"/> <button class="text-action svelte-1uha8ag" type="submit">Edit amount</button></form>`);
				} else {
					$$renderer.push(`<!--[-1--><h2 class="svelte-1uha8ag">Top-up amount</h2> <p class="svelte-1uha8ag">Meter ${escape_html(meterLabel(data.account.meters, meter.digitalNumber))} · ${escape_html(meter.customerName)}</p> <!---->`);
					PurchaseAmount($$renderer, {
						action: "?/reviewPurchase" + context,
						initialAmount: form?.amount ?? data.repeatAmount,
						tariffKobo: meter.tariffKobo
					});
					$$renderer.push(`<!---->`);
				}
				$$renderer.push(`<!--]-->`);
			} else if (!data.account.purchasesAvailable) $$renderer.push(`<!--[1--><h2 class="svelte-1uha8ag">Credit purchases are temporarily unavailable</h2> <a href="/?tab=history">Track an existing purchase</a>`);
			else $$renderer.push(`<!--[-1--><h2 class="svelte-1uha8ag">Choose a meter</h2> <p class="svelte-1uha8ag">Select a meter to view its tariff and enter a top-up amount.</p>`);
			$$renderer.push(`<!--]--></section> <section class="card svelte-1uha8ag"><h2 class="svelte-1uha8ag">Your meters</h2> <ul class="meters svelte-1uha8ag">`);
			const each_array_1 = ensure_array_like(data.account.meters.filter((item) => item.active));
			if (each_array_1.length !== 0) {
				$$renderer.push("<!--[-->");
				for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
					let meter = each_array_1[$$index_1];
					$$renderer.push(`<li class="svelte-1uha8ag"><a${attr("href", "/?tab=purchase&meter=" + encodeURIComponent(meter.digitalNumber))}${attr("aria-current", data.selected === meter.digitalNumber ? "true" : void 0)} class="svelte-1uha8ag">`);
					Gauge($$renderer, {
						size: 21,
						"aria-hidden": "true"
					});
					$$renderer.push(`<!----><span class="svelte-1uha8ag"><strong>${escape_html(meterLabel(data.account.meters, meter.digitalNumber))}</strong></span> `);
					Arrow_right($$renderer, {
						size: 16,
						"aria-hidden": "true"
					});
					$$renderer.push(`<!----></a></li>`);
				}
			} else $$renderer.push(`<!--[!--><li class="svelte-1uha8ag">You have no active meters.</li>`);
			$$renderer.push(`<!--]--></ul></section></div>`);
		}
		$$renderer.push(`<!--]--></main>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map