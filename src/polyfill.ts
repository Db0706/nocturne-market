// web3.js and snarkjs expect Node's Buffer. Imported first, before any module that uses it.
import { Buffer } from "buffer";
(globalThis as any).Buffer ??= Buffer;
