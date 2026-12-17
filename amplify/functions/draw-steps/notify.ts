/**
 * DrawCircle step 5: Notify. Owner: C2.
 * Writes one in-app Notice row per member ("Your envelope is ready"). No names. §9.
 */
import { log } from "../_common/log";

export const handler = async (event: { circleId: string; version: number }) => {
  log({ step: "draw.notify", circleId: event.circleId });
  throw new Error("TODO(C2): write envelope_ready Notice per member (§9)");
};
