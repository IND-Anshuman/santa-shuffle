/**
 * startDraw handler. Owner: C1 + C2.
 * TODO: organizer check, conditional status write (open->drawing), bump drawVersion,
 * sfn.StartExecution({ name: `${circleId}-v${drawVersion}` }). DRAW_SM_ARN from env.
 */
import type { AppSyncHandler } from "../_common/appsync";
import { log } from "../_common/log";

export const handler: AppSyncHandler<{ circleId: string }> = async (event) => {
  log({ step: "startDraw", circleId: event.arguments.circleId, caller: event.identity?.sub });
  throw new Error("TODO(C1/C2): startDraw (§9)");
};
