import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BlockedPair, Receipt } from "../../shared/types";
import { merkleRoot } from "../../shared/receipt";
import {
  alok,
  amend,
  ask,
  CAST,
  circleOf,
  cloud,
  dev,
  drawn,
  everyone,
  gather,
  ira,
  leela,
  nikhil,
  noticesFor,
  omkar,
  recipientsIn,
  rowsIn,
  startCloud,
} from "../support/circle";
import { runExecution, steps, type Step } from "../support/machine";

startCloud();

const five = [ira, nikhil, dev, alok, leela];
const meets = (recipients: Map<string, string>, { a, b }: BlockedPair) =>
  recipients.get(a) === b || recipients.get(b) === a;
const kindsFor = async (circleId: string, member: string) =>
  (await noticesFor(circleId, member)).map(({ kind }) => kind);

describe("startDraw in one lambda", () => {
  it("seals one valid ring for everyone", async () => {
    const { circleId } = await gather(everyone);
    const rule = { a: ira, b: nikhil };
    await ask("setRules", ira, { circleId, rules: [rule] });
    await ask("setVetoes", dev, { circleId, vetoedIds: [alok, leela] });
    expect(await ask("startDraw", ira, { circleId })).toEqual({ status: "drawing", version: 1 });

    const recipients = await recipientsIn(circleId, everyone);
    expect(new Set(recipients.values())).toEqual(new Set(everyone));
    for (const [giver, recipient] of recipients) {
      expect(recipient).not.toBe(giver);
      expect(recipients.get(recipient)).not.toBe(giver);
    }
    for (const pair of [rule, { a: dev, b: alok }, { a: dev, b: leela }]) {
      expect(meets(recipients, pair)).toBe(false);
    }
    expect((await ask("lobby", ira, { circleId })).circle.status).toBe("drawn");
  });

  it("publishes the first receipt over every commitment", async () => {
    const { circleId } = await drawn(five);
    const receipts = (await rowsIn("Receipt", circleId)) as unknown as (Receipt & {
      memberIds: string[];
    })[];
    expect(receipts).toHaveLength(1);
    const [receipt] = receipts;
    expect(receipt).toMatchObject({
      __typename: "Receipt",
      version: 1,
      prevRoot: null,
      changedCount: 5,
      memberIds: five,
    });
    expect(receipt.commitments).toHaveLength(5);
    expect(receipt.root).toBe(await merkleRoot(receipt.commitments));
  });

  it("tells everyone once, without naming anybody", async () => {
    const { circleId } = await drawn(five);
    const notices = await noticesFor(circleId);
    expect(notices.map(({ owner }) => owner).sort()).toEqual([...five].sort());
    expect(new Set(notices.map(({ kind }) => kind))).toEqual(new Set(["envelope_ready"]));
    for (const { name } of CAST) expect(notices[0].body).not.toContain(name);
  });

  it("leaves nothing half done on the circle", async () => {
    const { circleId } = await drawn(five);
    const circle = await circleOf(circleId);
    for (const field of ["staged", "unsent", "healing", "trouble"])
      expect(circle).not.toHaveProperty(field);
  });

  it("stores only ciphertext in the sealed table", async () => {
    const { circleId } = await drawn(five);
    const rows = await rowsIn("Sealed", circleId);
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual([
        "circleId",
        "expiresAt",
        "giverId",
        "sealed",
        "version",
      ]);
      const text = Buffer.from(row.sealed as Uint8Array).toString("latin1");
      for (const member of five) expect(text).not.toContain(member);
    }
    expect(new Set(rows.map(({ sealed }) => (sealed as Uint8Array).length)).size).toBe(1);
  });

  it("draws forty people", async () => {
    const crowd = [ira, ...Array.from({ length: 39 }, () => crypto.randomUUID())];
    const { circleId } = await drawn(crowd);
    expect(new Set((await recipientsIn(circleId, crowd)).values()).size).toBe(40);
  });

  it("reads every page of a long list", async () => {
    cloud.tables.pageSize = 2;
    const { circleId } = await drawn(everyone);
    expect(await rowsIn("Sealed", circleId)).toHaveLength(everyone.length);
  });

  it("leaves out an organizer who isn't playing", async () => {
    const { circleId } = await gather(five);
    await ask("leaveCircle", ira, { circleId });
    await ask("startDraw", ira, { circleId });
    const recipients = await recipientsIn(circleId, five.slice(1));
    expect([...recipients.values()]).not.toContain(ira);
    await expect(ask("openEnvelope", ira, { circleId })).rejects.toThrow("not_taking_part");
  });

  it("needs the organizer and three players", async () => {
    const { circleId } = await gather([ira, dev]);
    await expect(ask("startDraw", dev, { circleId })).rejects.toThrow("organizer_only");
    await expect(ask("startDraw", omkar, { circleId })).rejects.toThrow("circle_not_found");
    await expect(ask("startDraw", ira, { circleId })).rejects.toThrow("too_few_members");
    expect((await circleOf(circleId)).status).toBe("open");
  });

  it("runs once however often it is pressed", async () => {
    const { circleId } = await gather(five);
    const presses = await Promise.allSettled(
      Array.from({ length: 4 }, () => ask("startDraw", ira, { circleId })),
    );
    expect(presses.some(({ status }) => status === "fulfilled")).toBe(true);
    expect(await rowsIn("Receipt", circleId)).toHaveLength(1);
    expect((await circleOf(circleId)).drawVersion).toBe(1);
    await expect(ask("startDraw", ira, { circleId })).rejects.toThrow("already_drawn");
  });

  it("never runs again over a draw that has just finished", async () => {
    const { circleId } = await gather(five);
    cloud.beforeNext("TransactWriteItems", () => ask("startDraw", ira, { circleId }));
    await expect(ask("startDraw", ira, { circleId })).rejects.toThrow("already_drawn");
    expect(await circleOf(circleId)).toMatchObject({ status: "drawn", drawVersion: 1 });
  });

  it("reopens the circle when sealing breaks, then draws again", async () => {
    const { circleId } = await gather(five);
    cloud.failNext("Encrypt", "AccessDeniedException");
    await expect(ask("startDraw", ira, { circleId })).rejects.toThrow("something_went_wrong");
    expect((await circleOf(circleId)).status).toBe("open");
    expect(await kindsFor(circleId, ira)).toEqual(["draw_interrupted"]);
    expect(await ask("startDraw", ira, { circleId })).toMatchObject({ version: 2 });
    expect(new Set((await recipientsIn(circleId, five)).values()).size).toBe(5);
  });

  it("takes over a draw that stalled", async () => {
    const { circleId } = await gather(five);
    await amend("Circle", { id: circleId }, { status: "drawing", drawVersion: 4, busyUntil: 1 });
    expect((await ask("lobby", ira, { circleId })).stalled).toBe(true);
    expect((await ask("lobby", dev, { circleId })).stalled).toBe(false);
    expect(await ask("startDraw", ira, { circleId })).toMatchObject({ version: 5 });
    expect((await circleOf(circleId)).status).toBe("drawn");
  });

  it("reopens a stalled draw that has lost too many players", async () => {
    const { circleId } = await gather([ira, dev]);
    await amend("Circle", { id: circleId }, { status: "drawing", drawVersion: 1, busyUntil: 1 });
    await expect(ask("startDraw", ira, { circleId })).rejects.toThrow("too_few_members");
    expect((await circleOf(circleId)).status).toBe("open");
  });

  it("leaves a draw that is still running alone", async () => {
    const { circleId } = await gather(five);
    const busyUntil = Math.floor(Date.now() / 1000) + 30;
    await amend("Circle", { id: circleId }, { status: "drawing", drawVersion: 4, busyUntil });
    expect((await ask("lobby", ira, { circleId })).stalled).toBe(false);
    expect(await ask("startDraw", ira, { circleId })).toEqual({ status: "drawing", version: 4 });
    expect((await circleOf(circleId)).status).toBe("drawing");
  });
});

describe("a draw nobody can complete", () => {
  const hemIn = async (circleId: string, member: string, others: string[]) =>
    ask("setRules", ira, { circleId, rules: others.map((other) => ({ a: member, b: other })) });

  it("tells the organizer which rule to drop", async () => {
    const { circleId } = await gather(five);
    await hemIn(circleId, dev, [ira, nikhil, alok]);
    await ask("startDraw", ira, { circleId });
    const { circle, trouble } = await ask("lobby", ira, { circleId });
    expect(circle.status).toBe("failed");
    expect(trouble).toMatch(/no-swaps.*Dev and Ira|no-swaps.*Ira and Dev/);
    expect(await kindsFor(circleId, ira)).toEqual(["draw_failed"]);
    expect((await ask("lobby", dev, { circleId })).trouble).toBeNull();
    expect(await rowsIn("Sealed", circleId)).toHaveLength(0);
    expect(await rowsIn("Receipt", circleId)).toHaveLength(0);
  });

  it("counts people when one rule isn't enough", async () => {
    const { circleId } = await gather(five);
    await hemIn(circleId, dev, [ira, nikhil, alok, leela]);
    await ask("startDraw", ira, { circleId });
    expect((await ask("lobby", ira, { circleId })).trouble).toBe(
      "1 person can give to nobody. Removing one pair rule isn't enough, so try loosening a few.",
    );
  });

  it("asks only the people whose vetoes matter, and names no one", async () => {
    const { circleId } = await gather(five);
    await hemIn(circleId, dev, [ira, nikhil]);
    await ask("setVetoes", dev, { circleId, vetoedIds: [alok, leela] });
    await ask("setVetoes", nikhil, { circleId, vetoedIds: [] });
    await ask("startDraw", ira, { circleId });
    const { trouble } = await ask("lobby", ira, { circleId });
    for (const { name } of CAST) expect(trouble).not.toContain(name);
    expect(trouble).not.toMatch(/\d/);
    expect(await kindsFor(circleId, dev)).toEqual(["veto_prompt"]);
    expect(await kindsFor(circleId, nikhil)).toEqual([]);
  });

  it("never blames a rule for someone who has gone", async () => {
    const { circleId } = await gather(five);
    await hemIn(circleId, dev, [ira, nikhil, alok]);
    await amend("PublicRule", { circleId, ruleId: "gone" }, { a: dev, b: omkar });
    await ask("startDraw", ira, { circleId });
    expect((await ask("lobby", ira, { circleId })).trouble).not.toContain("Someone");
  });

  it("stays vague in a tiny circle", async () => {
    const { circleId } = await gather([ira, dev, alok]);
    await hemIn(circleId, dev, [ira, alok]);
    await ask("startDraw", ira, { circleId });
    expect((await ask("lobby", ira, { circleId })).trouble).toBe(
      "No valid draw with the current rules. Try removing a pair rule or ask people to loosen their private choices.",
    );
  });

  it("draws after the rule is dropped", async () => {
    const { circleId } = await gather(five);
    await hemIn(circleId, dev, [ira, nikhil, alok, leela]);
    await ask("startDraw", ira, { circleId });
    await ask("setRules", ira, { circleId, rules: [] });
    expect(await ask("startDraw", ira, { circleId })).toMatchObject({ version: 2 });
    expect((await circleOf(circleId)).status).toBe("drawn");
  });

  it("can be pressed again after someone loosens a veto", async () => {
    const { circleId } = await gather(five);
    await hemIn(circleId, dev, [ira, nikhil]);
    await ask("setVetoes", dev, { circleId, vetoedIds: [alok, leela] });
    await ask("startDraw", ira, { circleId });
    await ask("setVetoes", dev, { circleId, vetoedIds: [] });
    await ask("startDraw", ira, { circleId });
    const circle = await circleOf(circleId);
    expect(circle.status).toBe("drawn");
    expect(circle).not.toHaveProperty("trouble");
  });
});

describe("startDraw through step functions", () => {
  beforeEach(() => {
    vi.stubEnv("DRAW_SM_ARN", "arn:aws:states:ap-south-1:000000000000:stateMachine:DrawCircle");
    cloud.workflows.executions = [];
    return () => vi.unstubAllEnvs();
  });

  it("starts one execution, named after the version", async () => {
    const { circleId } = await gather(five);
    await Promise.all(Array.from({ length: 3 }, () => ask("startDraw", ira, { circleId })));
    expect(cloud.workflows.executions).toEqual([
      { name: `${circleId}-v1`, input: JSON.stringify({ circleId, version: 1 }), isRunning: true },
    ]);
    expect((await circleOf(circleId)).status).toBe("drawing");
  });

  it("reaches the same end when every step runs twice", async () => {
    const { circleId } = await gather(five);
    await ask("startDraw", ira, { circleId });
    const { failed } = await runExecution({ repeats: 2 });
    expect(failed).toBe(false);
    expect(await rowsIn("Receipt", circleId)).toHaveLength(1);
    expect(await noticesFor(circleId)).toHaveLength(5);
    expect(new Set((await recipientsIn(circleId, five)).values()).size).toBe(5);
  });

  it("passes on only counts between steps", async () => {
    const { circleId } = await gather(five);
    await ask("startDraw", ira, { circleId });
    const run = { circleId, version: 1 };
    expect(await steps.validate(run)).toEqual({ ...run, counts: { members: 5 } });
    expect(await steps.solveAndSeal(run)).toEqual({ ...run, ok: true, counts: { members: 5 } });
    expect(await steps.publishReceipt(run)).toEqual({ ...run, counts: { changed: 5 } });
    expect(await steps.notify(run)).toEqual({ ...run, counts: { notified: 5 } });
  });

  it("refuses to publish or explain out of turn", async () => {
    const { circleId } = await gather(five);
    await ask("startDraw", ira, { circleId });
    const run = { circleId, version: 1 };
    await expect(steps.publishReceipt(run)).rejects.toThrow("stale_run");
    await steps.solveAndSeal(run);
    await steps.publishReceipt(run);
    await expect(steps.explain(run)).rejects.toThrow("stale_run");
    expect((await circleOf(circleId)).status).toBe("drawn");
  });

  it("clears the envelope of someone who left after a failed draw", async () => {
    const { circleId } = await gather(five);
    await ask("startDraw", ira, { circleId });
    await runExecution({ breakAt: "publishReceipt" });
    expect(await rowsIn("Sealed", circleId)).toHaveLength(5);
    await ask("leaveCircle", dev, { circleId });
    await ask("startDraw", ira, { circleId });
    await runExecution();
    const sealed = await rowsIn("Sealed", circleId);
    expect(sealed.map(({ giverId }) => giverId).sort()).toEqual(
      five.filter((id) => id !== dev).sort(),
    );
  });

  it("explains once when the explainer runs twice", async () => {
    const { circleId } = await gather(five);
    const rules = five.filter((member) => member !== dev).map((b) => ({ a: dev, b }));
    await ask("setRules", ira, { circleId, rules });
    await ask("startDraw", ira, { circleId });
    expect((await runExecution({ repeats: 2 })).failed).toBe(false);
    expect(await kindsFor(circleId, ira)).toEqual(["draw_failed"]);
  });

  it.each<Step>(["validate", "solveAndSeal", "publishReceipt"])(
    "reopens when %s breaks",
    async (breakAt) => {
      const { circleId } = await gather(five);
      await ask("startDraw", ira, { circleId });
      expect((await runExecution({ breakAt })).failed).toBe(true);
      expect((await circleOf(circleId)).status).toBe("open");
      expect(await circleOf(circleId)).not.toHaveProperty("staged");
      expect(await rowsIn("Receipt", circleId)).toHaveLength(0);
      expect(await kindsFor(circleId, ira)).toEqual(["draw_interrupted"]);
      await ask("startDraw", ira, { circleId });
      await runExecution();
      expect((await circleOf(circleId)).status).toBe("drawn");
    },
  );

  it("still tells everyone when the last step breaks", async () => {
    const { circleId } = await gather(five);
    await ask("startDraw", ira, { circleId });
    await runExecution({ breakAt: "notify" });
    expect((await circleOf(circleId)).status).toBe("drawn");
    expect(await noticesFor(circleId)).toHaveLength(5);
  });

  it("ignores steps from a draw that was replaced", async () => {
    const { circleId } = await gather(five);
    await ask("startDraw", ira, { circleId });
    const old = { circleId, version: 1 };
    await steps.release(old);
    await ask("startDraw", ira, { circleId });
    for (const step of ["validate", "solveAndSeal", "publishReceipt", "explain"] as const) {
      await expect(steps[step](old)).rejects.toThrow("stale_run");
    }
    const before = await circleOf(circleId);
    await steps.release(old);
    await steps.notify(old);
    expect(await circleOf(circleId)).toEqual(before);
  });

  it("cannot seal over a draw that was released while solving", async () => {
    const { circleId } = await gather(five);
    await ask("startDraw", ira, { circleId });
    const run = { circleId, version: 1 };
    cloud.beforeNext("Encrypt", () => steps.release(run));
    await expect(steps.solveAndSeal(run)).rejects.toThrow("stale_run");
    expect(await rowsIn("Sealed", circleId)).toHaveLength(0);
  });

  it("reopens when the execution can't start", async () => {
    const { circleId } = await gather(five);
    cloud.failNext("StartExecution", "StateMachineDoesNotExist");
    await expect(ask("startDraw", ira, { circleId })).rejects.toThrow("something_went_wrong");
    expect((await circleOf(circleId)).status).toBe("open");
  });

  it("never resets a running draw because a second press failed", async () => {
    const { circleId } = await gather(five);
    await ask("startDraw", ira, { circleId });
    cloud.failNext("StartExecution", "StateMachineDoesNotExist");
    await expect(ask("startDraw", ira, { circleId })).rejects.toThrow("something_went_wrong");
    expect((await circleOf(circleId)).status).toBe("drawing");
    expect((await runExecution()).failed).toBe(false);
    expect((await circleOf(circleId)).status).toBe("drawn");
  });
});
