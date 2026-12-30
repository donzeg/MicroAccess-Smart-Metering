import { create_server } from './index.js';
const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	app_dir: "_app",
	app_path: "_app",
	assets: new Set([]),
	mime_types: {},
	client: {start:"_app/immutable/entry/start.CNanJe9q.js",app:"_app/immutable/entry/app.DzjKzX7H.js",imports:["_app/immutable/entry/start.CNanJe9q.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/uBIymjUX.js","_app/immutable/chunks/CqzvN1Xj.js","_app/immutable/chunks/C80z0Qwx.js","_app/immutable/chunks/Dp-CuGla.js","_app/immutable/chunks/KxWdUq7-.js","_app/immutable/chunks/ltWLYdD2.js","_app/immutable/entry/app.DzjKzX7H.js","_app/immutable/chunks/BIxDLk7X.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
	
	nodes: [
		__memo(() => import('./nodes/0.js')),
		__memo(() => import('./nodes/1.js')),
		__memo(() => import('./nodes/2.js')),
		__memo(() => import('./nodes/3.js'))
	],
	remotes: {
		
	},
	routes: [
		{
			id: "/",
			pattern: /^\/$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 2 },
			endpoint: null
		},
		{
			id: "/branding-logo",
			pattern: /^\/branding-logo\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/branding-logo/_server.ts.js'))
		},
		{
			id: "/download/[...resource]",
			pattern: /^\/download(?:\/([^]*))?\/?$/,
			params: [{"name":"resource","optional":false,"rest":true,"chained":true}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/download/_...resource_/_server.ts.js'))
		},
		{
			id: "/payment-return",
			pattern: /^\/payment-return\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/payment-return/_server.ts.js'))
		},
		{
			id: "/[section=information]",
			pattern: /^\/([^/]+?)\/?$/,
			params: [{"name":"section","matcher":"information","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 3 },
			endpoint: null
		}
	],
	prerendered_routes: new Set([]),
	matchers: async () => {
		const { params } = await import('./entries/params.js');
		return params;
	},
	server_assets: {}
}
})();
export const server = create_server(manifest);