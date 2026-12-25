// Groth16 proving (snarkjs) and Solana byte encoding (alt_bn128 / EIP-197, A negated).
import * as snarkjs from "snarkjs";
import { BASE_Q } from "./constants.ts";
import { toBe32, concat } from "./field.ts";
import { sha256 } from "@noble/hashes/sha256";
import { ARTIFACT_SHA256 } from "./artifact-hashes.ts";
import { SealedError } from "./errors.ts";

export interface EncodedProof { a: number[]; b: number[]; c: number[] }
export type CircuitName = "mint" | "claim" | "spend" | "vspend" | "bid" | "auction" | "claimwin";

// Artifact base: a filesystem directory (Node) or an http(s) URL prefix (browser). snarkjs accepts both.
// Bundlers (webpack, Turbopack) treat `new URL("…", import.meta.url)` as an asset to pack, even through a constant.
// The path is joined at run time and import.meta.url read through a variable, so neither matches that pattern.
const REPO_ARTIFACTS = ["..", "..", "circuits", "artifacts"].join("/");
const MODULE_URL = import.meta.url;
const isNode = typeof (globalThis as any).process?.versions?.node === "string";
let artifactDir: string = ((globalThis as any).process?.env?.NSA_ARTIFACTS as string | undefined)
  ?? (isNode ? new URL(REPO_ARTIFACTS, MODULE_URL).pathname : "/artifacts");
export function setArtifactDir(dir: string) { artifactDir = dir.replace(/\/$/, ""); cache.clear(); }
export function getArtifactDir() { return artifactDir; }
const art = (f: string) => `${artifactDir}/${f}`;
const isUrl = (d: string) => /^https?:/.test(d) || (!isNode && d.startsWith("/"));

// Circuit files are loaded once, checked against the SHA-256 pinned in this package, and kept in memory.
// snarkjs reads Uint8Array inputs the same way in Node and browsers, so one path serves both.
const cache = new Map<string, Promise<Uint8Array>>();
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
async function loadBytes(f: string): Promise<Uint8Array> {
  let bytes: Uint8Array;
  if (isUrl(artifactDir)) {
    let r: Response;
    try { r = await fetch(art(f)); } catch (e: any) { throw new SealedError("ArtifactUnavailable", `cannot download ${f} from ${artifactDir} (${String(e?.message ?? e).slice(0, 100)})`); }
    if (!r.ok) throw new SealedError("ArtifactUnavailable", `${art(f)} answered ${r.status}`);
    bytes = new Uint8Array(await r.arrayBuffer());
  } else {
    const fs = await import(/* webpackIgnore: true */ /* @vite-ignore */ "node:fs"); // Node only
    try { bytes = new Uint8Array(fs.readFileSync(art(f))); }
    catch { throw new SealedError("ArtifactUnavailable", `missing ${art(f)}: set NSA_ARTIFACTS, call setArtifactDir(), or connect with connectNode()`); }
  }
  const want = ARTIFACT_SHA256[f];
  if (want && hex(sha256(bytes)) !== want) throw new SealedError("ArtifactMismatch", `${f} from ${artifactDir} does not match the hash pinned in this SDK (wrong setup or tampered file)`);
  return bytes;
}
function artifact(f: string): Promise<Uint8Array> {
  let p = cache.get(f);
  if (!p) { p = loadBytes(f); cache.set(f, p); p.catch(() => cache.delete(f)); }
  return p;
}
async function readJson(f: string): Promise<any> { return JSON.parse(new TextDecoder().decode(await artifact(f))); }
export function artifactManifest(): Promise<any> { return readJson("manifest.json"); }
/** Download and check every circuit up front (e.g. behind a loading screen) so the first move doesn't wait. */
export async function preloadArtifacts(circuits: CircuitName[] = ["mint", "claim", "spend", "vspend"]) {
  await Promise.all(circuits.flatMap((c) => [artifact(`${c}.wasm`), artifact(`${c}.zkey`)]));
}

const g1 = (p: string[]) => concat(toBe32(BigInt(p[0])), toBe32(BigInt(p[1])));
const g2 = (p: string[][]) => concat(toBe32(BigInt(p[0][1])), toBe32(BigInt(p[0][0])), toBe32(BigInt(p[1][1])), toBe32(BigInt(p[1][0])));
const neg = (p: string[]) => { const y = BigInt(p[1]) % BASE_Q; return [p[0], (y === 0n ? 0n : BASE_Q - y).toString()]; };

export function encodeProof(proof: any): EncodedProof {
  return { a: Array.from(g1(neg(proof.pi_a))), b: Array.from(g2(proof.pi_b)), c: Array.from(g1(proof.pi_c)) };
}

export interface ProveResult { proof: EncodedProof; publicSignals: bigint[]; ms: number }
export async function prove(circuit: CircuitName, inputs: Record<string, unknown>): Promise<ProveResult> {
  const t0 = performance.now();
  const norm = JSON.parse(JSON.stringify(inputs, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
  const [wasm, zkey] = await Promise.all([artifact(`${circuit}.wasm`), artifact(`${circuit}.zkey`)]);
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(norm, wasm, zkey);
  return { proof: encodeProof(proof), publicSignals: publicSignals.map((s: string) => BigInt(s)), ms: performance.now() - t0 };
}
export async function verifyOffchain(circuit: CircuitName, proofJson: any, publicSignals: string[]): Promise<boolean> {
  const vk = await readJson(`${circuit}.vk.json`);
  return snarkjs.groth16.verify(vk, publicSignals, proofJson);
}
/** Release snarkjs worker threads (needed for CLI/test exit). */
export async function shutdownProver() { const g: any = globalThis as any; if (g.curve_bn128) { await g.curve_bn128.terminate(); g.curve_bn128 = null; } }
