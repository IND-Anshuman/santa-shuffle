import { describe, expect, it, vi } from "vitest";
import {
  access,
  type Action,
  type FunctionName,
  type Setting,
} from "../../amplify/functions/access";
import {
  alok,
  amend,
  ask,
  cloud,
  dev,
  everyone,
  gather,
  ira,
  leela,
  nikhil,
  startCloud,
} from "../support/circle";
import type { Call } from "../support/cloud";
import { steps, type Step } from "../support/machine";

startCloud();

const used = new Map<FunctionName, Set<string>>();

const settingFor = (value: unknown) =>
  Object.keys(process.env).find(
    (name) => /_(TABLE|KEY_ID|SM_ARN)$/.test(name) && process.env[name] === value,
  );

function grantsIn({ operation, input }: Call): string[] {
  if (operation === "StartExecution") return [`${settingFor(input.stateMachineArn)} ${operation}`];
  if (operation === "Encrypt" || operation === "Decrypt") {
    return [`${settingFor(input.KeyId)} ${operation}`];
  }
  if (operation !== "TransactWriteItems") return [`${settingFor(input.TableName)} ${operation}`];
  return (input.TransactItems as Record<string, { TableName: string }>[]).map((action) => {
    const [[kind, { TableName }]] = Object.entries(action);
    return `${settingFor(TableName)} ${kind === "ConditionCheck" ? "ConditionCheckItem" : `${kind}Item`}`;
  });
}

async function as<T>(name: FunctionName, work: () => Promise<T>): Promise<T> {
  cloud.calls = [];
  const result = await work();
  const seen = used.get(name) ?? new Set();
  for (const call of cloud.calls) for (const grant of grantsIn(call)) seen.add(grant);
  used.set(name, seen);
  return result;
}

const flat = (name: FunctionName) =>
  Object.entries(access[name] as Partial<Record<Setting, Action[]>>).flatMap(([setting, actions]) =>
    actions.map((action) => `${setting} ${action}`),
  );

describe("access", () => {
  it("lists exactly what each function uses", async () => {
    vi.stubEnv("DRAW_SM_ARN", "draw");
    vi.stubEnv("HEAL_SM_ARN", "heal");
    const run = (step: Step, version: number, circleId: string) =>
      as(step, () => steps[step]({ circleId, version }) as Promise<unknown>);
    const stuck = [nikhil, alok, leela].map((b) => ({ a: dev, b }));

    const { circleId, token } = await as("circle", () => gather(everyone));
    const person = { circleId, token, name: "Dev", city: "Pune" };
    await as("circle", async () => {
      await ask("joinCircle", dev, person);
      await ask("setRules", ira, { circleId, rules: stuck });
      await ask("setRules", ira, { circleId, rules: [] });
      await ask("leaveCircle", dev, { circleId });
      await ask("joinCircle", dev, person);
      await ask("leaveCircle", ira, { circleId });
      await ask("joinCircle", ira, { ...person, name: "Ira" });
      await ask("lobby", ira, { circleId });
    });
    await as("vetoes", async () => {
      await ask("setVetoes", nikhil, { circleId, vetoedIds: [alok] });
      await ask("setVetoes", nikhil, { circleId });
    });

    await as("startDraw", () => ask("startDraw", ira, { circleId }));
    await run("release", 1, circleId);
    await as("startDraw", async () => {
      cloud.failNext("StartExecution", "StateMachineDoesNotExist");
      await ask("startDraw", ira, { circleId }).catch(() => undefined);
    });
    await ask("startDraw", ira, { circleId });
    await run("validate", 3, circleId);
    await amend("Sealed", { circleId, giverId: "gone" }, { version: 1 });
    await run("solveAndSeal", 3, circleId);
    await run("publishReceipt", 3, circleId);
    await run("notify", 3, circleId);
    await as("circle", async () => {
      await ask("setBought", nikhil, { circleId, bought: true });
      await ask("setBought", nikhil, { circleId, bought: false });
      await ask("leaveCircle", dev, { circleId });
    });
    await as("open", async () => {
      await ask("openEnvelope", nikhil, { circleId });
      await ask("santaView", nikhil, { circleId });
    });
    await ask("setBought", nikhil, { circleId, bought: true });
    await as("ship", async () => {
      const posted = { circleId, shipped: true, courier: "dtdc", trackingId: "D1" };
      await ask("setShipped", nikhil, posted);
      await ask("saveProof", nikhil, { circleId, image: "/9j/4A==", type: "image/jpeg" });
      await ask("shipmentProof", nikhil, { circleId, giverId: nikhil });
      await ask("shipments", nikhil, { circleId });
      await ask("setShipped", nikhil, { circleId, shipped: false });
      await ask("setReceived", alok, { circleId, received: true });
      await ask("remindShippers", ira, { circleId });
    });
    await ask("setBought", nikhil, { circleId, bought: false });
    await as("heal", async () => {
      await ask("previewHeal", ira, { circleId, leavingId: dev });
      await ask("confirmHeal", ira, { circleId, leavingId: dev });
    });
    await run("healStep", 4, circleId);
    await run("release", 4, circleId);
    await ask("leaveCircle", alok, { circleId });
    await ask("confirmHeal", ira, { circleId, leavingId: alok });
    await steps.healStep({ circleId, version: 5 });
    await amend("Circle", { id: circleId }, { busyUntil: 1 });
    await as("heal", () => ask("confirmHeal", ira, { circleId, leavingId: alok }));
    await ask("leaveCircle", leela, { circleId });
    await ask("confirmHeal", ira, { circleId, leavingId: leela });
    await steps.healStep({ circleId, version: 6 });
    await amend("Circle", { id: circleId }, { busyUntil: 1, revealDate: "2020-01-01" });
    await as("reveal", () => ask("revealPairings", nikhil, { circleId }));
    await as("ship", () => ask("shipments", ira, { circleId }));

    const failing = await gather([ira, nikhil, dev, alok, leela]);
    await ask("setVetoes", dev, { circleId: failing.circleId, vetoedIds: [ira] });
    await ask("setRules", ira, { circleId: failing.circleId, rules: stuck });
    cloud.workflows.executions = [];
    await ask("startDraw", ira, { circleId: failing.circleId });
    await run("explain", 1, failing.circleId);
    vi.unstubAllEnvs();

    for (const name of Object.keys(access) as FunctionName[]) {
      expect([...(used.get(name) ?? [])].sort(), name).toEqual(flat(name).sort());
    }
  });
});
