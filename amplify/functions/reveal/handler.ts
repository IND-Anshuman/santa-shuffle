/**
 * reveal handler — revealPairings. Owner: C2.
 * TODO(C2): refuse before revealDate (organizer tz); KMS Decrypt all pairings + caller's
 * own vetoes; set Circle status 'revealed'; return pairings + salts + vetoes + receipts.
 */
import type { AppSyncHandler } from "../_common/appsync";
import { log } from "../_common/log";

export const handler: AppSyncHandler<{ circleId: string }> = async (event) => {
  log({ step: "revealPairings", circleId: event.arguments.circleId, caller: event.identity?.sub });
  throw new Error("TODO(C2): revealPairings (§11)");
};
