/**
 * shared/heal — Ripple Heal. technical-plan.md §10.
 * Owner: C2. Pure TS, rng injected. Gated by tests/heal.test.ts.
 */
import type { HealInput, HealResult, HealPreview } from "../types";

/**
 * Re-route around a dropout X. splice (k=0) -> ripple (k=2) -> full redraw.
 * Returns the new full assignment and exactly which givers changed.
 */
export function heal(_input: HealInput): HealResult {
  // TODO(C2): implement splice/ripple/full per §10. Downgrade ripple->splice->full
  // when no legal decoy permutation survives.
  throw new Error("heal.heal not implemented yet (technical-plan.md §10)");
}

/** Dry-run: same logic, nothing sealed, returns the privacy-meter numbers. */
export function previewHeal(_input: HealInput): HealPreview {
  // TODO(C2): run heal in dry-run mode and report notified count + cover + weak.
  throw new Error("heal.previewHeal not implemented yet (technical-plan.md §10)");
}
