import { Keypair, PublicKey } from "@solana/web3.js";
import { Deployment, b32, bn } from "./deployment.ts";
import { RECORD_KIND, VERIFIER_VERSION } from "./constants.ts";
import { Fe, randomFe, fromBe } from "./field.ts";
import * as H from "./hash.ts";
import { ShieldedAddress } from "./keys.ts";
import { encodeNote, sealRuleFields, sealToOwner, NoteOpening, PT } from "./payload.ts";
import { mintWitness } from "./witness.ts";
import { prove } from "./proof.ts";
import { nameBytes } from "./pdas.ts";
import { SealedError } from "./errors.ts";

export interface FieldSpecInput { name: string; class: number; size: number; writer: number; disclosable: boolean; revealRuleKind?: number }
export interface CollectionInfo { address: PublicKey; collectionId: Fe; policyHash: Fe; wmask: number; dmask: number; polVer: number; authority: PublicKey; exportEnabled: boolean }

export interface PoolParamsInput { maxDeposit: bigint; maxWithdraw?: bigint; tvlCap?: bigint; screener?: PublicKey }
const poolParams = (p: PoolParamsInput) => ({ maxDeposit: bn(p.maxDeposit), maxWithdraw: bn(p.maxWithdraw ?? 0n), tvlCap: bn(p.tvlCap ?? 0n), screener: p.screener ?? PublicKey.default });
const U64_MAX = 2n ** 64n - 1n;
/** Field values are six u64 slots per side; anything else fails deep inside the prover with an opaque error. */
function checkSlots(name: string, v: bigint[]) {
  if (!Array.isArray(v) || v.length !== 6) throw new SealedError("InvalidActionInput", `${name} needs exactly 6 values (got ${Array.isArray(v) ? v.length : typeof v})`);
  v.forEach((x, i) => { if (typeof x !== "bigint" || x < 0n || x > U64_MAX) throw new SealedError("FieldRange", `${name}[${i}] must be a bigint in u64 range`); });
}
const BPF_UPGRADEABLE = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");

export class StudioClient {
  constructor(readonly d: Deployment) {}

  /** One-time protocol initialisation (admin). allowTestProviders MUST be false on value-bearing clusters. */
  async initProtocol(admin: Keypair, p: { chainTag: bigint; treasury: PublicKey; feeBps: number; allowTestProviders: boolean }) {
    const ix = await this.d.program.methods.initialize(bn(p.chainTag), p.treasury, p.feeBps, p.allowTestProviders)
      .accountsPartial({ admin: admin.publicKey }).instruction();
    await this.d.send([ix], [admin], 400_000);
    return this.d.load();
  }

  /**
   * Shielded SOL pool guardrails (admin). maxDeposit 0 disables deposits; maxWithdraw / tvlCap 0 = no limit.
   * screener: optional key that must co-sign every deposit (PublicKey.default = none).
   */
  async initPool(admin: Keypair, p: PoolParamsInput) {
    const ix = await this.d.program.methods.initPool(poolParams(p)).accountsPartial({ pool: this.d.pda.pool(), admin: admin.publicKey }).instruction();
    return this.d.send([ix], [admin], 100_000);
  }
  async setPool(admin: Keypair, p: PoolParamsInput) {
    const ix = await this.d.program.methods.setPool(poolParams(p)).accountsPartial({ pool: this.d.pda.pool(), admin: admin.publicKey }).instruction();
    return this.d.send([ix], [admin], 100_000);
  }
  /** Rotate admin and treasury. Signed by the current admin, or by the program's upgrade authority. */
  async setAuthorities(authority: Keypair, admin: PublicKey, treasury: PublicKey, viaUpgradeAuthority = false) {
    const programData = viaUpgradeAuthority ? PublicKey.findProgramAddressSync([this.d.programId.toBytes()], BPF_UPGRADEABLE)[0] : null;
    const ix = await this.d.program.methods.setAuthorities(admin, treasury).accountsPartial({ authority: authority.publicKey, programData }).instruction();
    const r = await this.d.send([ix], [authority], 100_000);
    await this.d.load();
    return r;
  }

  async createCollection(authority: Keypair, nonce: bigint, p: { name: string; uri: string; maxSupply: bigint; ownerWriteMask: number; discloseMask: number; exportEnabled: boolean }): Promise<CollectionInfo> {
    const address = this.d.pda.collection(authority.publicKey, nonce);
    const ix = await this.d.program.methods.createCollection(bn(nonce), {
      name: Array.from(nameBytes(p.name, 32)), uri: Array.from(nameBytes(p.uri, 96)), maxSupply: bn(p.maxSupply),
      ownerWriteMask: p.ownerWriteMask, discloseMask: p.discloseMask, exportEnabled: p.exportEnabled,
    }).accountsPartial({ collection: address, authority: authority.publicKey, payer: this.d.relayer.publicKey }).instruction();
    await this.d.send([ix], [authority], 100_000);
    return this.collection(address);
  }
  async collection(address: PublicKey): Promise<CollectionInfo> {
    const c = await this.d.program.account.collection.fetch(address);
    return { address, collectionId: fromBe(Uint8Array.from(c.collectionId)), policyHash: fromBe(Uint8Array.from(c.policyHash)), wmask: c.ownerWriteMask,
      dmask: c.discloseMask, polVer: c.policyVersion, authority: c.authority, exportEnabled: c.exportEnabled };
  }

  async registerSchema(authority: Keypair, collection: PublicKey, fields: FieldSpecInput[], upgradeAuthority = authority.publicKey): Promise<{ address: PublicKey; index: number }> {
    if (fields.length !== 12) throw new SealedError("InvalidSchema", "schema needs exactly 12 field slots (6 owner + 6 rule)");
    const c = await this.d.program.account.collection.fetch(collection);
    const index = c.schemaCount;
    const address = this.d.pda.schema(collection, index);
    const ix = await this.d.program.methods.registerSchema(fields.map((f) => ({ name: Array.from(nameBytes(f.name, 16)), class: f.class, size: f.size, writer: f.writer, disclosable: f.disclosable, revealRuleKind: f.revealRuleKind ?? 0 })) as any, upgradeAuthority)
      .accountsPartial({ collection, schema: address, authority: authority.publicKey, payer: this.d.relayer.publicKey }).instruction();
    await this.d.send([ix], [authority], 100_000);
    return { address, index };
  }

  async registerRule(authority: Keypair, name: string, version: number, p: { kind: number; providerKind: number; provider: PublicKey; computationId: Uint8Array; maxPlayers: number; mutates: boolean; randomness: number; eligible: PublicKey[]; outputSchema?: Uint8Array }): Promise<PublicKey> {
    const nb = nameBytes(name, 16);
    const address = this.d.pda.rule(authority.publicKey, nb, version);
    const ix = await this.d.program.methods.registerRule(Array.from(nb), version, {
      kind: p.kind, providerKind: p.providerKind, provider: p.provider, computationId: Array.from(p.computationId), maxPlayers: p.maxPlayers,
      mutates: p.mutates, randomness: p.randomness, eligible: p.eligible, outputSchema: Array.from(p.outputSchema ?? new Uint8Array(32)),
    }).accountsPartial({ rule: address, authority: authority.publicKey, payer: this.d.relayer.publicKey }).instruction();
    await this.d.send([ix], [authority], 100_000);
    return address;
  }

  async recognizeRule(authority: Keypair, collection: PublicKey, rule: PublicKey): Promise<PublicKey> {
    const address = this.d.pda.recognition(collection, rule);
    const ix = await this.d.program.methods.recognizeRule().accountsPartial({ collection, rule, recognition: address, authority: authority.publicKey, payer: this.d.relayer.publicKey }).instruction();
    await this.d.send([ix], [authority], 60_000);
    return address;
  }

  async setMinter(authority: Keypair, collection: PublicKey, minter: PublicKey) {
    const ix = await this.d.program.methods.setMinter(minter).accountsPartial({ collection, authority: authority.publicKey }).instruction();
    await this.d.send([ix], [authority], 50_000);
  }

  /** Build the opening of a fresh asset. Rule-only/sealed fields are sealed to the rule-data provider. */
  newAsset(col: CollectionInfo, schema: number, ownerFields: bigint[], ruleFields: bigint[], ruleProviderPub: Uint8Array, owner: { div: Fe }, asset: Fe = randomFe()): NoteOpening {
    this.d.requireLoaded();
    if (asset === 0n) throw new SealedError("InvalidAsset", "asset id 0 is reserved");
    checkSlots("ownerFields", ownerFields); checkSlots("ruleFields", ruleFields);
    const rsalt = randomFe();
    return {
      collection: col.address, coll: col.collectionId, asset, div: owner.div, blind: randomFe(), wmask: col.wmask, dmask: col.dmask, polVer: col.polVer,
      schema, version: 1, fields: ownerFields, osalt: randomFe(), ruleCommit: H.ruleCommit(ruleFields, rsalt),
      ruleBlob: sealRuleFields(ruleProviderPub, col.collectionId, schema, ruleFields, rsalt),
    };
  }

  /**
   * registerWrap: make a fresh collection (no mints, export disabled) the private wrapper of a Metaplex Core
   * collection. Irreversible: the collection's max supply becomes 0, so only seal_core can create its notes.
   */
  async registerWrap(authority: Keypair, col: CollectionInfo, coreCollection: PublicKey) {
    this.d.requireLoaded();
    if (col.exportEnabled) throw new SealedError("InvalidActionInput", "a wrapper collection must have export disabled");
    const ix = await this.d.program.methods.registerWrap()
      .accountsPartial({ collection: col.address, wrap: this.d.pda.wrap(col.address), coreCollection, authority: authority.publicKey, payer: this.d.relayer.publicKey })
      .instruction();
    return this.d.send([ix], [authority], 200_000);
  }

  /** mintPrivate: issue directly into the recipient's private ownership. No public token is created. */
  async mintPrivate(issuer: Keypair, col: CollectionInfo, schema: number, recipient: ShieldedAddress, ownerFields: bigint[], ruleFields: bigint[], ruleProviderPub: Uint8Array, opts: { asset?: Fe } = {}) {
    const opening = this.newAsset(col, schema, ownerFields, ruleFields, ruleProviderPub, recipient, opts.asset);
    return this.issue(issuer, col, opening, recipient.ownerPk, recipient.viewPub, 0);
  }

  /** Entitlement for a claimant who supplied csHash = H(CS, secret) and a view key. Issuer never learns the secret. */
  async createEntitlement(issuer: Keypair, col: CollectionInfo, schema: number, claimant: { csHash: Fe; viewPub: Uint8Array; claimIndex: bigint }, ownerFields: bigint[], ruleFields: bigint[], ruleProviderPub: Uint8Array) {
    const opening = this.newAsset(col, schema, ownerFields, ruleFields, ruleProviderPub, { div: claimant.claimIndex });
    return this.issue(issuer, col, opening, claimant.csHash, claimant.viewPub, 1);
  }

  private async issue(issuer: Keypair, col: CollectionInfo, n: NoteOpening, recipientKey: Fe, viewPub: Uint8Array, kind: 0 | 1) {
    const w = mintWitness({ domain: this.d.domain, coll: n.coll, policy: col.policyHash, schema: n.schema, asset: n.asset, recipient: recipientKey, blind: n.blind,
      ownerCommit: H.ownerCommit(n.fields, n.osalt), ruleCommit: n.ruleCommit, kind });
    const pt = encodeNote(n, kind === 0 ? PT.NOTE : PT.ENTITLEMENT);
    const { record } = await this.d.createRecord(kind === 0 ? RECORD_KIND.NOTE : RECORD_KIND.ENTITLEMENT, sealToOwner(viewPub, pt, this.d.domain, kind === 0 ? RECORD_KIND.NOTE : RECORD_KIND.ENTITLEMENT));
    const p = await prove("mint", w.inputs);
    const ix = await this.d.program.methods.mintPrivate({ verifierVersion: VERIFIER_VERSION, proof: p.proof, schemaIndex: n.schema, marker: b32(w.marker), leaf: b32(w.leaf), kind })
      .accountsPartial({ collection: col.address, schema: this.d.pda.schema(col.address, n.schema), marker: this.d.pda.marker(w.marker), record, issuer: issuer.publicKey, payer: this.d.relayer.publicKey })
      .instruction();
    this.d.hint(this.d.pda.marker(w.marker), "DuplicateAsset");
    const stats = await this.d.send([ix], [issuer], 400_000);
    return { asset: n.asset, leaf: w.leaf, marker: w.marker, record, proveMs: p.ms, stats };
  }
}
