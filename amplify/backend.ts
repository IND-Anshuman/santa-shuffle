/**
 * Backend composition root. docs/core.md; technical-plan.md §8, §9. Owner: C1.
 *
 * Single source of truth: amplify/functions/access.ts lists every setting each function
 * reads and the actions it takes on it, and a test fails if that list drifts from the
 * code. This file wires the infra straight from that same list — for each function we
 * addEnvironment() every setting and grant exactly those actions — so the deployed
 * permissions can never drift from what the handlers actually use. That is the whole
 * least-privilege story: the IAM policy is generated from the code's declared needs.
 *
 * Stacks (docs/core.md): all functions are resourceGroupName:"data", so they share the
 * Amplify data stack. The two KMS keys and both state machines MUST live in that same
 * stack — the key policies name the function roles and the machines invoke the function
 * Lambdas, so a separate stack would create a CloudFormation cycle. The custom tables go
 * there too; only the dashboard/alarms sit in their own Observability stack.
 */
import { defineBackend } from "@aws-amplify/backend";
import { Duration, Stack } from "aws-cdk-lib";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cwactions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as iam from "aws-cdk-lib/aws-iam";
import type * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import type * as kms from "aws-cdk-lib/aws-kms";
import type * as sfn from "aws-cdk-lib/aws-stepfunctions";
import type * as lambda from "aws-cdk-lib/aws-lambda";
import { CfnFunction } from "aws-cdk-lib/aws-lambda";
import * as sns from "aws-cdk-lib/aws-sns";

import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { circle } from "./functions/circle/resource";
import { vetoes } from "./functions/vetoes/resource";
import { startDraw } from "./functions/draw/resource";
import { open } from "./functions/open/resource";
import { heal } from "./functions/heal/resource";
import { reveal } from "./functions/reveal/resource";
import { validate, solveAndSeal, publishReceipt, notify, explain, release } from "./functions/draw-steps/resource";
import { healStep } from "./functions/heal-step/resource";
import { access, type Action, type FunctionName, type Setting } from "./functions/access";
import { createSealedData } from "./custom/sealed";
import { createWorkflows, stateMachineFailureAlarm } from "./custom/workflows";

const backend = defineBackend({
  auth,
  data,
  circle,
  vetoes,
  startDraw,
  open,
  heal,
  reveal,
  validate,
  solveAndSeal,
  publishReceipt,
  notify,
  explain,
  release,
  healStep,
});

const L = (f: { resources: { lambda: lambda.IFunction } }) => f.resources.lambda as lambda.Function;

// ---------------- custom resources, all in the data stack ----------------
const dataStack = Stack.of(L(backend.solveAndSeal));
const sealed = createSealedData(dataStack);
const { drawStateMachine, healStateMachine } = createWorkflows(dataStack, {
  validate: L(backend.validate),
  solveAndSeal: L(backend.solveAndSeal),
  publishReceipt: L(backend.publishReceipt),
  notify: L(backend.notify),
  explain: L(backend.explain),
  release: L(backend.release),
  healStep: L(backend.healStep),
});

// TTL on the Amplify-managed model tables too (docs/core.md: "the amplify ones too").
const model = (name: string): dynamodb.ITable => backend.data.resources.tables[name];
for (const name of ["Circle", "Wishlist", "Receipt", "Notice"]) {
  backend.data.resources.cfnResources.amplifyDynamoDbTables[name].timeToLiveAttribute = {
    attributeName: "expiresAt",
    enabled: true,
  };
}

// ---------------- resolve each Setting to the resource that backs it ----------------
const tableFor: Record<string, dynamodb.ITable> = {
  CIRCLE_TABLE: model("Circle"),
  MEMBER_TABLE: sealed.memberTable,
  PUBLIC_RULE_TABLE: sealed.publicRuleTable,
  VETO_TABLE: sealed.vetoTable,
  SEALED_TABLE: sealed.sealedTable,
  RECEIPT_TABLE: model("Receipt"),
  WISHLIST_TABLE: model("Wishlist"),
  NOTICE_TABLE: model("Notice"),
};
const keyFor: Record<string, { cmk: kms.Key; purpose: string }> = {
  PAIRING_KEY_ID: { cmk: sealed.pairingKey, purpose: "pairing" },
  VETO_KEY_ID: { cmk: sealed.vetoKey, purpose: "veto" },
};
const machineFor: Record<string, sfn.StateMachine> = {
  DRAW_SM_ARN: drawStateMachine,
  HEAL_SM_ARN: healStateMachine,
};
const lambdaFor: Record<FunctionName, lambda.Function> = {
  circle: L(backend.circle),
  vetoes: L(backend.vetoes),
  startDraw: L(backend.startDraw),
  validate: L(backend.validate),
  solveAndSeal: L(backend.solveAndSeal),
  publishReceipt: L(backend.publishReceipt),
  notify: L(backend.notify),
  explain: L(backend.explain),
  release: L(backend.release),
  open: L(backend.open),
  heal: L(backend.heal),
  healStep: L(backend.healStep),
  reveal: L(backend.reveal),
};

/**
 * KMS grants go in the key policy, scoped by encryption context (docs/core.md): the
 * principal may Encrypt/Decrypt only when kms:EncryptionContext:purpose matches, so a
 * grant on the pairing key is useless against anything not sealed as a pairing.
 */
function grantKey(cmk: kms.Key, fn: lambda.Function, actions: Action[], purpose: string): void {
  cmk.addToResourcePolicy(
    new iam.PolicyStatement({
      principals: [fn.grantPrincipal],
      actions: actions.map((a) => `kms:${a}`),
      resources: ["*"], // "*" in a key policy means this key
      conditions: { StringEquals: { "kms:EncryptionContext:purpose": purpose } },
    }),
  );
}

// ---------------- generate env + least-privilege grants from access.ts ----------------
for (const name of Object.keys(access) as FunctionName[]) {
  const fn = lambdaFor[name];
  const settings = access[name] as Partial<Record<Setting, Action[]>>;
  for (const setting of Object.keys(settings) as Setting[]) {
    const actions = settings[setting] as Action[];
    if (setting in tableFor) {
      const table = tableFor[setting];
      fn.addEnvironment(setting, table.tableName);
      table.grant(fn, ...actions.map((a) => `dynamodb:${a}`));
    } else if (setting in keyFor) {
      const { cmk, purpose } = keyFor[setting];
      fn.addEnvironment(setting, cmk.keyId);
      grantKey(cmk, fn, actions, purpose);
    } else if (setting in machineFor) {
      const sm = machineFor[setting];
      fn.addEnvironment(setting, sm.stateMachineArn);
      sm.grantStartExecution(fn);
    }
  }
}

// ---------------- observability: X-Ray end to end ----------------
const xray = iam.ManagedPolicy.fromAwsManagedPolicyName("AWSXRayDaemonWriteAccess");
for (const fn of Object.values(lambdaFor)) {
  (fn.node.defaultChild as CfnFunction).addPropertyOverride("TracingConfig.Mode", "Active");
  fn.role?.addManagedPolicy(xray);
}
backend.data.resources.cfnResources.cfnGraphqlApi.xrayEnabled = true;

const obs = backend.createStack("Observability");
const alerts = new sns.Topic(obs, "OpsAlerts", { displayName: "Sealed Santa ops alerts" });
const action = new cwactions.SnsAction(alerts);

for (const [id, sm] of [
  ["DrawFailed", drawStateMachine],
  ["HealFailed", healStateMachine],
] as const) {
  stateMachineFailureAlarm(obs, `${id}Alarm`, sm).addAlarmAction(action);
}
new cloudwatch.Alarm(obs, "SolveErrors", {
  metric: lambdaFor.solveAndSeal.metricErrors({ period: Duration.minutes(5) }),
  threshold: 1,
  evaluationPeriods: 1,
  comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
  treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
  alarmDescription: "solveAndSeal threw — a draw failed to seal",
}).addAlarmAction(action);

const dashboard = new cloudwatch.Dashboard(obs, "Dashboard", {
  dashboardName: `SealedSanta-${obs.stackName}`,
});
dashboard.addWidgets(
  new cloudwatch.GraphWidget({
    title: "DrawCircle executions",
    left: [drawStateMachine.metricStarted(), drawStateMachine.metricSucceeded(), drawStateMachine.metricFailed()],
  }),
  new cloudwatch.GraphWidget({
    title: "Core Lambda errors",
    left: [
      lambdaFor.solveAndSeal.metricErrors(),
      lambdaFor.open.metricErrors(),
      lambdaFor.reveal.metricErrors(),
      lambdaFor.healStep.metricErrors(),
    ],
  }),
  new cloudwatch.GraphWidget({
    title: "solveAndSeal duration (p95)",
    left: [lambdaFor.solveAndSeal.metricDuration({ statistic: "p95" })],
  }),
);
