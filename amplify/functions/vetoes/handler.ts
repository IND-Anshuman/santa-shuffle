/**
 * vetoes handler. Owner: C2.
 * TODO(C2): validate <= 2 ids, KMS Encrypt with veto context, write Veto CDK row.
 * The VETO_KEY_ID + VETO_TABLE come from env wired in backend.ts.
 */
import type { AppSyncHandler } from "../_common/appsync";
import { log } from "../_common/log";

export const handler: AppSyncHandler<{ circleId: string; vetoedIds: string[] }> = async (
  event,
) => {
  log({ step: "setVetoes", circleId: event.arguments.circleId, caller: event.identity?.sub });
  throw new Error("TODO(C2): setVetoes (§8)");
};
