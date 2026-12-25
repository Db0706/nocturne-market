import { TREE_DEPTH, ROOT_HISTORY } from "./constants.ts";
import { poseidon } from "./hash.ts";
import { Fe } from "./field.ts";

export const ZEROS: Fe[] = (() => { const z: Fe[] = [0n]; for (let i = 0; i < TREE_DEPTH; i++) z.push(poseidon([z[i], z[i]])); return z; })();

/** Client mirror of the on-chain incremental tree. Rebuilt from committed records (leaf, index). */
export class LocalTree {
  private layers: Map<number, Fe>[] = Array.from({ length: TREE_DEPTH + 1 }, () => new Map());
  size = 0;
  insertAt(index: number, leaf: Fe) {
    if (this.layers[0].has(index)) { if (this.layers[0].get(index) !== leaf) throw new Error(`leaf conflict at ${index}`); return; }
    this.layers[0].set(index, leaf); this.size = Math.max(this.size, index + 1);
    let idx = index;
    for (let lvl = 0; lvl < TREE_DEPTH; lvl++) {
      const sib = idx ^ 1;
      const l = idx & 1 ? this.node(lvl, sib) : this.node(lvl, idx);
      const r = idx & 1 ? this.node(lvl, idx) : this.node(lvl, sib);
      idx >>= 1;
      this.layers[lvl + 1].set(idx, poseidon([l, r]));
    }
  }
  /** Leaves must be contiguous from 0 for root/path correctness. */
  contiguous(): boolean { for (let i = 0; i < this.size; i++) if (!this.layers[0].has(i)) return false; return true; }
  node(lvl: number, idx: number): Fe { return this.layers[lvl].get(idx) ?? ZEROS[lvl]; }
  root(): Fe { return this.node(TREE_DEPTH, 0); }
  leaf(i: number): Fe | undefined { return this.layers[0].get(i); }
  path(index: number): Fe[] { const p: Fe[] = []; let idx = index; for (let lvl = 0; lvl < TREE_DEPTH; lvl++) { p.push(this.node(lvl, idx ^ 1)); idx >>= 1; } return p; }
  indexOf(leaf: Fe): number { for (const [i, v] of this.layers[0]) if (v === leaf) return i; return -1; }
}
export { ROOT_HISTORY };
