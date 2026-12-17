/**
 * open handler — openEnvelope / santaView. Owner: C2.
 * TODO(C2): KMS Decrypt with context { circleId, giverId: caller.sub, purpose:'pairing' };
 * santaView then reads the recipient's Wishlist ONLY after confirming the sealed pairing.
 */
import type { AppSyncHandler } from "../_common/appsync";
import { log } from "../_common/log";

export const handler: AppSyncHandler<{ circleId: string }> = async (event) => {
  const field = event.info.fieldName;
  log({ step: `open.${field}`, circleId: event.arguments.circleId, caller: event.identity?.sub });
  throw new Error("TODO(C2): openEnvelope / santaView (§8)");
};
