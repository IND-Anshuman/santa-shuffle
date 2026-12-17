import type { Run } from "../_common";
import { handler as explain } from "./explain";
import { handler as notify } from "./notify";
import { handler as publishReceipt } from "./publishReceipt";
import { handler as solveAndSeal } from "./solveAndSeal";
import { handler as validate } from "./validate";

export async function runDraw(run: Run): Promise<void> {
  await validate(run);
  const sealed = await solveAndSeal(run);
  if (!sealed.ok) {
    await explain(run);
    return;
  }
  await publishReceipt(run);
  await notify(run);
}
