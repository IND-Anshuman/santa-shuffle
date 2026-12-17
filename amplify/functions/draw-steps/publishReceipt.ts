/**
 * DrawCircle step 4: PublishReceipt. Owner: C2.
 * Builds the Merkle root from staged commitments (shared/receipt.buildReceipt), writes
 * Receipt v1, sets Circle status 'drawn'.
 */
import { log } from "../_common/log";

export const handler = async (event: { circleId: string; version: number }) => {
  log({ step: "draw.publishReceipt", circleId: event.circleId });
  throw new Error("TODO(C2): build merkle root, write Receipt, status='drawn' (§11)");
};
