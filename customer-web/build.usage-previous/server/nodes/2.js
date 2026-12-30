import * as server from '../entries/pages/_page.server.ts.js';

export const index = 2;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/+page.server.ts";
export const imports = ["_app/immutable/nodes/2.DSWRDiuV.js","_app/immutable/chunks/KxWdUq7-.js","_app/immutable/chunks/C80z0Qwx.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/Dp-CuGla.js","_app/immutable/chunks/ltWLYdD2.js"];
export const stylesheets = ["_app/immutable/assets/2.Cd22zq0Z.css"];
export const fonts = [];
