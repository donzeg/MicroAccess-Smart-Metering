import * as server from '../entries/pages/_layout.server.ts.js';

export const index = 0;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_layout.svelte.js')).default;
export { server };
export const server_id = "src/routes/+layout.server.ts";
export const imports = ["_app/immutable/nodes/0.BRse3nug.js","_app/immutable/chunks/KxWdUq7-.js","_app/immutable/chunks/Df4RZxJd.js","_app/immutable/chunks/ltWLYdD2.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/Dp-CuGla.js","_app/immutable/chunks/BIxDLk7X.js"];
export const stylesheets = ["_app/immutable/assets/0.4kQdbYlT.css"];
export const fonts = [];
