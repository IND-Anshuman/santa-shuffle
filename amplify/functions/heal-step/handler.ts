/**
 * HealCircle step: HealStep. Owner: C2.
 * TODO(C2): decrypt current pairings, run shared/heal.heal, re-seal changed rows only,
 * append Receipt vN+1 with prevRoot, return { changedCount, notifiedIds }.
 */
import { log } from "../_common/log";

export const handler = async (event: {
  circleId: string;
  leavingId: string;
  version: number;
}) => {
  log({ step: "heal.step", circleId: event.circleId });
  throw new Error("TODO(C2): heal re-solve + re-seal changed rows (§10)");
};
