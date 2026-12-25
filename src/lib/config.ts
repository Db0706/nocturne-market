// Runtime configuration. `?node=` overrides the node URL (useful for stream overlays pointed at another node).
const param = new URLSearchParams(location.search).get("node");
export const NODE_URL = (param ?? import.meta.env.VITE_NODE_URL ?? "http://127.0.0.1:8787").replace(/\/+$/, "");
/** In-browser burner wallet: development and automated tests only. Never enable on a public deployment. */
export const ALLOW_BURNER = import.meta.env.VITE_ALLOW_BURNER === "1";
/** Complete source of the deployed site (GPL-3.0). */
export const SOURCE_URL = "https://github.com/Db0706/nocturne-market";
