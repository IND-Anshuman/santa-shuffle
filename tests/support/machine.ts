import type { Run } from "../../amplify/functions/_common";
import { handler as explain } from "../../amplify/functions/draw-steps/explain";
import { handler as notify } from "../../amplify/functions/draw-steps/notify";
import { handler as publishReceipt } from "../../amplify/functions/draw-steps/publishReceipt";
import { handler as release } from "../../amplify/functions/draw-steps/release";
import { handler as solveAndSeal } from "../../amplify/functions/draw-steps/solveAndSeal";
import { handler as validate } from "../../amplify/functions/draw-steps/validate";
import { handler as healStep } from "../../amplify/functions/heal-step/handler";
import { cloud } from "./circle";

export const steps = { validate, solveAndSeal, publishReceipt, notify, explain, release, healStep };
export type Step = keyof typeof steps;

type State = Run & { ok?: boolean };

export interface Machine {
  repeats?: number;
  breakAt?: Step;
}

export async function runExecution({ repeats = 1, breakAt }: Machine = {}): Promise<{
  history: string;
  failed: boolean;
}> {
  const execution = cloud.workflows.executions.find(({ isRunning }) => isRunning);
  if (!execution) throw new Error("nothing is running");
  const history = [execution.input];
  const invoke = async (step: Step, state: State): Promise<State> => {
    if (step === breakAt) throw new Error("broken on purpose");
    const work = steps[step] as (run: Run) => Promise<State>;
    let output = state;
    for (let i = 0; i < repeats; i++)
      output = JSON.parse(JSON.stringify(await work(state))) as State;
    history.push(JSON.stringify(state), JSON.stringify(output));
    return output;
  };
  let state = JSON.parse(execution.input) as State;
  let failed = false;
  try {
    if (execution.name.includes("-h")) state = await invoke("healStep", state);
    else {
      state = await invoke("validate", state);
      state = await invoke("solveAndSeal", state);
    }
    if (state.ok === false) await invoke("explain", state);
    else {
      state = await invoke("publishReceipt", state);
      await invoke("notify", state);
    }
  } catch (error) {
    history.push(String(error));
    failed = true;
    await invoke("release", state);
  }
  execution.isRunning = false;
  return { history: history.join("\n"), failed };
}
