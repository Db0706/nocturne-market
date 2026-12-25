// SPDX-License-Identifier: GPL-3.0-or-later
// @arcium-hq/client imports Anchor's default export, which Anchor's browser build does not have: give it the namespace.
import * as anchor from "@anchor-lang/core";
export * from "@anchor-lang/core";
export default anchor;
