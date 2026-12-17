/**
 * DrawCircle step 2+3 MERGED: SolveAndSeal. Owner: C2.
 *
 * Reads members + public rules, DECRYPTS vetoes in memory, runs shared/solver.solve,
 * then ENCRYPTS each pairing and writes Sealed rows — all in this one Lambda. Writes
 * commitments to a staging field for publishReceipt. Returns { ok, version } or { ok:false }.
 *
 * Never returns or logs a recipient id. Never lets a pairing escape to SM state.
 */
import { log } from "../_common/log";
// import { solve } from "../../../shared/solver"; // enable once solve() is implemented

export const handler = async (event: { circleId: string; version: number }) => {
  log({ step: "draw.solveAndSeal", circleId: event.circleId });
  throw new Error(
    "TODO(C2): read members/rules, decrypt vetoes, solve, encrypt+write Sealed (§8,§9)",
  );
};
