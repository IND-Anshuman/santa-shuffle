/**
 * heal handler — previewHeal / confirmHeal. Owner: C2.
 * TODO(C2): previewHeal runs shared/heal.previewHeal (no sealing); confirmHeal checks
 * organizer + starts the HealCircle state machine. HEAL_SM_ARN from env.
 */
import type { AppSyncHandler } from "../_common/appsync";
import { log } from "../_common/log";

export const handler: AppSyncHandler<{ circleId: string; leavingId: string }> = async (
  event,
) => {
  const field = event.info.fieldName;
  log({ step: `heal.${field}`, circleId: event.arguments.circleId, caller: event.identity?.sub });
  throw new Error("TODO(C2): previewHeal / confirmHeal (§10)");
};
