/**
 * DrawCircle failure branch: Explain (why-not). Owner: C2.
 * 19-Dec scope: the SIMPLE message only ("No valid draw with the current rules...").
 * Sets status 'failed'. The full Hall-set version (§7) is built only if time remains.
 */
import { log } from "../_common/log";

export const handler = async (event: { circleId: string; version: number }) => {
  log({ step: "draw.explain", circleId: event.circleId });
  throw new Error("TODO(C2): simple why-not Notice + status='failed' (§7)");
};
