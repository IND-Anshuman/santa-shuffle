/**
 * DrawCircle step 1: Validate. Owner: C2.
 * Fails if < 3 active members or status != 'drawing'. Input/output: { circleId, version }.
 */
import { log } from "../_common/log";

export const handler = async (event: { circleId: string; version: number }) => {
  log({ step: "draw.validate", circleId: event.circleId });
  throw new Error("TODO(C2): validate >=3 active members, status==='drawing' (§9)");
};
