/**
 * Draw + Heal orchestration. docs/core.md §state machines. Owner: C1.
 *
 * NO PLAINTEXT IN STATE. Every step's input is exactly { circleId, version } and the
 * pairings are produced, sealed and written to DynamoDB entirely inside solveAndSeal /
 * healStep — they never cross a state boundary and so never land in Step Functions
 * execution history. Because the state carries no secret, full execution-data logging
 * and X-Ray are safe, which is what makes the draw auditable without making it leaky.
 *
 *   draw: Validate -> SolveAndSeal -> ($.solve.ok ? PublishReceipt -> Notify : Explain)
 *   heal: HealStep -> PublishReceipt -> Notify
 *
 * docs/core.md: every step is safe to run again; retry everything except `Refusal`
 * (which won't change); any error left over goes to `release`, which reopens the draw
 * or finishes/drops a repair. release gets the same retry. Both machines live in the
 * SAME stack as the Lambdas (see backend.ts) so the SM->Lambda and startDraw/heal->SM
 * edges stay inside one stack and CDK finds no cycle.
 */
import { Duration } from "aws-cdk-lib";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import type * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";
import * as sfn from "aws-cdk-lib/aws-stepfunctions";
import * as tasks from "aws-cdk-lib/aws-stepfunctions-tasks";
import { Construct } from "constructs";

export interface WorkflowLambdas {
  validate: lambda.IFunction;
  solveAndSeal: lambda.IFunction;
  publishReceipt: lambda.IFunction;
  notify: lambda.IFunction;
  explain: lambda.IFunction;
  release: lambda.IFunction;
  healStep: lambda.IFunction;
}

export interface Workflows {
  drawStateMachine: sfn.StateMachine;
  healStateMachine: sfn.StateMachine;
}

/** Only circleId + version ever go into a step payload. */
const RUN_INPUT = sfn.TaskInput.fromObject({
  circleId: sfn.JsonPath.stringAt("$.circleId"),
  version: sfn.JsonPath.numberAt("$.version"),
});

function retried<T extends sfn.TaskStateBase>(task: T): T {
  // a Refusal is terminal and won't change on a retry; everything else is transient
  task.addRetry({ errors: ["Refusal"], maxAttempts: 0 });
  task.addRetry({
    errors: ["States.ALL"],
    interval: Duration.seconds(2),
    maxAttempts: 3,
    backoffRate: 2,
  });
  return task;
}

/** Build one machine's states in their own construct scope, with a release-then-fail catch. */
function machine(
  parent: Construct,
  id: string,
  fns: WorkflowLambdas,
  build: (
    step: (id: string, fn: lambda.IFunction, opts?: Partial<tasks.LambdaInvokeProps>) => tasks.LambdaInvoke,
  ) => sfn.IChainable,
): sfn.StateMachine {
  const scope = new Construct(parent, `${id}Flow`);

  const release = retried(
    new tasks.LambdaInvoke(scope, "Release", {
      lambdaFunction: fns.release,
      payload: RUN_INPUT,
      resultPath: sfn.JsonPath.DISCARD,
    }),
  );
  const onError = release.next(new sfn.Fail(scope, "Failed", { error: "Unhandled" }));

  const step = (stepId: string, fn: lambda.IFunction, opts: Partial<tasks.LambdaInvokeProps> = {}) => {
    const task = new tasks.LambdaInvoke(scope, stepId, { lambdaFunction: fn, payload: RUN_INPUT, ...opts });
    retried(task);
    task.addCatch(onError, { resultPath: "$.error" });
    return task;
  };

  const log = new logs.LogGroup(scope, "Logs", { retention: logs.RetentionDays.ONE_MONTH });

  return new sfn.StateMachine(parent, id, {
    stateMachineType: sfn.StateMachineType.STANDARD,
    definitionBody: sfn.DefinitionBody.fromChainable(build(step)),
    timeout: Duration.minutes(5),
    tracingEnabled: true, // X-Ray — safe, no secrets in state
    logs: { destination: log, level: sfn.LogLevel.ALL, includeExecutionData: true },
  });
}

export function createWorkflows(scope: Construct, fns: WorkflowLambdas): Workflows {
  const drawStateMachine = machine(scope, "DrawCircle", fns, (step) => {
    const validate = step("Validate", fns.validate, { resultPath: sfn.JsonPath.DISCARD });
    const solveAndSeal = step("SolveAndSeal", fns.solveAndSeal, {
      resultSelector: { "ok.$": "$.Payload.ok" },
      resultPath: "$.solve",
    });
    const publishReceipt = step("PublishReceipt", fns.publishReceipt, { resultPath: sfn.JsonPath.DISCARD });
    const notify = step("Notify", fns.notify, { resultPath: sfn.JsonPath.DISCARD });
    const explain = step("Explain", fns.explain, { resultPath: sfn.JsonPath.DISCARD });

    const sealedOk = new sfn.Choice(scope, "Sealed?")
      .when(
        sfn.Condition.booleanEquals("$.solve.ok", true),
        publishReceipt.next(notify).next(new sfn.Succeed(scope, "Drawn")),
      )
      .otherwise(explain.next(new sfn.Succeed(scope, "Explained")));

    return validate.next(solveAndSeal).next(sealedOk);
  });

  const healStateMachine = machine(scope, "HealCircle", fns, (step) => {
    const healStep = step("HealStep", fns.healStep, { resultPath: sfn.JsonPath.DISCARD });
    const publishReceipt = step("PublishReceipt", fns.publishReceipt, { resultPath: sfn.JsonPath.DISCARD });
    const notify = step("Notify", fns.notify, { resultPath: sfn.JsonPath.DISCARD });
    return healStep.next(publishReceipt).next(notify).next(new sfn.Succeed(scope, "Healed"));
  });

  return { drawStateMachine, healStateMachine };
}

/** A failed-execution alarm the observability stack can hang an action on. */
export function stateMachineFailureAlarm(
  scope: Construct,
  id: string,
  sm: sfn.StateMachine,
): cloudwatch.Alarm {
  return new cloudwatch.Alarm(scope, id, {
    metric: sm.metricFailed({ period: Duration.minutes(5) }),
    threshold: 1,
    evaluationPeriods: 1,
    comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    alarmDescription: `${sm.stateMachineName} had a failed execution`,
  });
}
