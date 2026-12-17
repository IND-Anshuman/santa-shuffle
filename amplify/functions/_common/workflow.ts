import { ExecutionAlreadyExists, SFNClient, StartExecutionCommand } from "@aws-sdk/client-sfn";
import type { Run } from "./appsync";
import type { CircleRow } from "./dynamo";

const PATIENCE_SECONDS = { workflow: 600, inline: 60 };

let client: SFNClient | undefined;
const sfn = () => (client ??= new SFNClient({}));

const nowInSeconds = () => Math.floor(Date.now() / 1000);

export const hasWorkflow = (arnSetting: string) => Boolean(process.env[arnSetting]);

export const busyUntil = (arnSetting: string) =>
  nowInSeconds() + PATIENCE_SECONDS[hasWorkflow(arnSetting) ? "workflow" : "inline"];

export const hasStalled = (circle: CircleRow) => nowInSeconds() > (circle.busyUntil ?? 0);

export async function launch(
  arnSetting: string,
  label: string,
  { circleId, version }: Run,
  inline: (run: Run) => Promise<void>,
): Promise<void> {
  const stateMachineArn = process.env[arnSetting];
  if (!stateMachineArn) return inline({ circleId, version });
  try {
    await sfn().send(
      new StartExecutionCommand({
        stateMachineArn,
        name: `${circleId}-${label}${version}`,
        input: JSON.stringify({ circleId, version }),
      }),
    );
  } catch (error) {
    if (!(error instanceof ExecutionAlreadyExists)) throw error;
  }
}
