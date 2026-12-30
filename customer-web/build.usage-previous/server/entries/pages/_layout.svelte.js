import { d as attr, g as escape_html, i as derived, o as ensure_array_like, s as head, t as attr_class } from "../../chunks/server2.js";
import { t as page } from "../../chunks/state.js";
import { a as release, n as developer, r as information } from "../../chunks/identity.js";
// ../web/src/lib/product/ProductFooter.svelte
function ProductFooter($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { customer = false } = $$props;
		const year = (/* @__PURE__ */ new Date()).getFullYear();
		const name = derived(() => page.data.branding.name);
		$$renderer.push(`<footer${attr_class("svelte-1axqzgb", void 0, { "customer": customer })}><div class="inner svelte-1axqzgb"><div class="identity svelte-1axqzgb"><span>© ${escape_html(year)} <a${attr("href", developer.website)} class="svelte-1axqzgb">${escape_html(developer.name)}</a></span> <span>${escape_html(name())} Smart Metering</span></div> <div class="links svelte-1axqzgb"><span class="release svelte-1axqzgb">Version ${escape_html(release)} · Preview</span> <nav aria-label="Product information" class="svelte-1axqzgb"><!--[-->`);
		const each_array = ensure_array_like(Object.entries(information));
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [section, label] = each_array[$$index];
			$$renderer.push(`<a${attr("href", "/" + section)}${attr("aria-current", page.url.pathname === "/" + section ? "page" : void 0)} class="svelte-1axqzgb">${escape_html(label)}</a>`);
		}
		$$renderer.push(`<!--]--></nav></div></div></footer>`);
	});
}
// src/routes/+layout.svelte
function _layout($$renderer, $$props) {
	let { children } = $$props;
	head("12qhfyh", $$renderer, ($$renderer) => {
		$$renderer.push(`<meta name="theme-color" content="#001d46"/>`);
	});
	children($$renderer);
	$$renderer.push(`<!----> `);
	ProductFooter($$renderer, { customer: true });
	$$renderer.push(`<!---->`);
}
export { _layout as default };

//# sourceMappingURL=_layout.svelte.js.map