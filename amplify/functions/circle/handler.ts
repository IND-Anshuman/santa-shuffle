/**
 * circle handler. Owner: C2. Routes by info.fieldName (createCircle/joinCircle/...).
 * TODO(C2): invite-token hashing (§5), memberIds conditional writes, <40 member cap,
 * status==='open' checks, Member-row writes to the CDK table.
 */
import type { AppSyncHandler } from "../_common/appsync";
import { log } from "../_common/log";

export const handler: AppSyncHandler<Record<string, unknown>> = async (event) => {
  const field = event.info.fieldName;
  log({ step: `circle.${field}`, caller: event.identity?.sub });

  switch (field) {
    case "createCircle":
      throw new Error("TODO(C2): createCircle (§5)");
    case "joinCircle":
      throw new Error("TODO(C2): joinCircle (§5)");
    case "leaveCircle":
      throw new Error("TODO(C2): leaveCircle");
    case "setRules":
      throw new Error("TODO(C2): setRules");
    case "lobby":
      throw new Error("TODO(C2): lobby (poll every 4s, §3)");
    default:
      throw new Error(`circle: unhandled field ${field}`);
  }
};
