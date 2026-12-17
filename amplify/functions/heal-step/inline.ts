import type { Run } from "../_common";
import { handler as notify } from "../draw-steps/notify";
import { handler as publishReceipt } from "../draw-steps/publishReceipt";
import { handler as healStep } from "./handler";

export async function runHeal(run: Run): Promise<void> {
  await healStep(run);
  await publishReceipt(run);
  await notify(run);
}
