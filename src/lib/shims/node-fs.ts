// SPDX-License-Identifier: GPL-3.0-or-later
// Browser stand-in for Node's `fs` as imported by @arcium-hq/client (used there only to upload circuits from disk).
const readFileSync = () => { throw new Error("fs is not available in the browser build"); };
export default { readFileSync };
export { readFileSync };
