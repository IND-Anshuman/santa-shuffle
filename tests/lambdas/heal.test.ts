import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifyReveal } from "../../shared/receipt";
import type { Receipt } from "../../shared/types";
import {
  alok,
  amend,
  ask,
  circleOf,
  cloud,
  dev,
  drawn,
  erase,
  everyone,
  gather,
  ira,
  leela,
  nikhil,
  noticesFor,
  omkar,
  recipientsIn,
  rowIn,
  rowsIn,
  startCloud,
} from "../support/circle";
import { runExecution, steps, type Step } from "../support/machine";

startCloud();

const five = [ira, nikhil, dev, alok, leela];
const without = (members: string[], gone: string) => members.filter((member) => member !== gone);
const changedBetween = (before: Map<string, string>, after: Map<string, string>) =>
  [...after]
    .filter(([giver, recipient]) => before.get(giver) !== recipient)
    .map(([giver]) => giver);
const santaOf = (recipients: Map<string, string>, person: string) =>
  [...recipients].find(([, recipient]) => recipient === person)?.[0] as string;

const sitsInThree = (recipients: Map<string, string>, person: string) =>
  recipients.get(recipients.get(recipients.get(person) as string) as string) === person;

async function leaving(members: string[], leaver: string) {
  for (;;) {
    const { circleId, token } = await drawn(members);
    const before = await recipientsIn(circleId, members);
    if (members.length > 3 && sitsInThree(before, leaver)) continue;
    await ask("leaveCircle", leaver, { circleId });
    return { circleId, token, before };
  }
}

async function receiptsIn(circleId: string) {
  return (
    (await rowsIn("Receipt", circleId)) as unknown as (Receipt & { memberIds: string[] })[]
  ).sort((left, right) => left.version - right.version);
}

describe("previewHeal", () => {
  it("measures each mode without changing anything", async () => {
    const { circleId } = await leaving(everyone, dev);
    const before = [
      await circleOf(circleId),
      await rowsIn("Sealed", circleId),
      await noticesFor(circleId),
    ];
    const preview = (mode?: string) => ask("previewHeal", ira, { circleId, leavingId: dev, mode });
    expect(await preview()).toEqual({
      notified: 3,
      cover: "1 in 3",
      weak: false,
      mode: "ripple",
      remaining: 8,
    });
    expect(await preview("splice")).toMatchObject({ notified: 1, cover: "1 in 1", mode: "splice" });
    expect(await preview("full")).toMatchObject({ notified: 8, mode: "full" });
    expect([
      await circleOf(circleId),
      await rowsIn("Sealed", circleId),
      await noticesFor(circleId),
    ]).toEqual(before);
  });

  it("uses the circle's own mode when none is given", async () => {
    const { circleId } = await leaving(everyone, dev);
    await ask("setRules", ira, { circleId, rules: { healMode: "splice" } });
    expect(await ask("previewHeal", ira, { circleId, leavingId: dev, mode: null })).toMatchObject({
      mode: "splice",
    });
  });

  it("admits weak cover in a small circle", async () => {
    const { circleId } = await leaving(five, dev);
    expect(await ask("previewHeal", ira, { circleId, leavingId: dev })).toMatchObject({
      weak: true,
      remaining: 4,
    });
  });

  it("is refused in every wrong situation", async () => {
    const { circleId } = await leaving(everyone, dev);
    const args = { circleId, leavingId: dev };
    await expect(ask("previewHeal", alok, args)).rejects.toThrow("organizer_only");
    await expect(ask("previewHeal", ira, { ...args, leavingId: alok })).rejects.toThrow(
      "not_leaving",
    );
    await expect(ask("previewHeal", ira, { ...args, mode: "magic" })).rejects.toThrow(
      "invalid_heal_mode",
    );
    const open = await gather(five);
    await expect(ask("previewHeal", ira, { ...args, circleId: open.circleId })).rejects.toThrow(
      "not_drawn_yet",
    );
  });

  it("waits when it catches the ring half written", async () => {
    const { circleId } = await leaving(everyone, dev);
    await erase("Sealed", { circleId, giverId: alok });
    await expect(ask("previewHeal", ira, { circleId, leavingId: dev })).rejects.toThrow(
      "repair_in_progress",
    );
  });

  it("says so when nobody is left to repair with", async () => {
    const { circleId } = await leaving([ira, dev, alok], dev);
    await expect(ask("previewHeal", ira, { circleId, leavingId: dev })).rejects.toThrow(
      "no_valid_heal",
    );
  });
});

describe("confirmHeal in one lambda", () => {
  it("repairs the ring by changing only a few envelopes", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    const santa = santaOf(before, dev);
    expect(await ask("confirmHeal", ira, { circleId, leavingId: dev })).toEqual({
      status: "healing",
      version: 2,
    });

    const rest = without(everyone, dev);
    const after = await recipientsIn(circleId, rest);
    const changed = changedBetween(before, after);
    expect(new Set(after.values())).toEqual(new Set(rest));
    expect(changed).toContain(santa);
    expect(changed).toHaveLength(3);
    const told = (await noticesFor(circleId)).filter(({ kind }) => kind === "recipient_changed");
    expect(told.map(({ owner }) => owner).sort()).toEqual(changed.sort());
    expect(new Set(told.map(({ body }) => body)).size).toBe(1);
  });

  it("leaves every other envelope exactly as it was", async () => {
    const { circleId } = await leaving(everyone, dev);
    const before = new Map((await rowsIn("Sealed", circleId)).map((row) => [row.giverId, row]));
    cloud.calls = [];
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const after = await rowsIn("Sealed", circleId);
    expect(after).toHaveLength(8);
    const resealed = after
      .filter(({ version }) => version === 2)
      .map(({ giverId }) => giverId as string);
    expect(resealed).toHaveLength(3);
    for (const row of after) {
      if (!resealed.includes(row.giverId as string)) expect(row).toEqual(before.get(row.giverId));
    }
    const order = cloud.calls
      .filter(({ operation }) => operation === "Encrypt")
      .map(({ input }) => (input.EncryptionContext as Record<string, string>).giverId);
    expect(order).toEqual([...resealed].sort());
  });

  it("only touches the affected giver in splice mode", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    await ask("confirmHeal", ira, { circleId, leavingId: dev, mode: "splice" });
    const after = await recipientsIn(circleId, without(everyone, dev));
    expect(changedBetween(before, after)).toEqual([santaOf(before, dev)]);
    expect(after.get(santaOf(before, dev))).toBe(before.get(dev));
  });

  it("re-deals to everyone in full mode", async () => {
    const { circleId } = await leaving(everyone, dev);
    const old = await receiptsIn(circleId);
    await ask("confirmHeal", ira, { circleId, leavingId: dev, mode: "full" });
    const [, latest] = await receiptsIn(circleId);
    expect(latest.changedCount).toBe(8);
    expect(latest.commitments.some((commitment) => old[0].commitments.includes(commitment))).toBe(
      false,
    );
  });

  it("links a new receipt to the old one", async () => {
    const { circleId } = await leaving(everyone, dev);
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const [first, second] = await receiptsIn(circleId);
    expect(second).toMatchObject({ version: 2, prevRoot: first.root, changedCount: 3 });
    expect(second.commitments).toHaveLength(8);
    expect(second.memberIds).not.toContain(dev);
  });

  it("shuts the leaver out", async () => {
    const { circleId, token } = await leaving(everyone, dev);
    await amend("PublicRule", { circleId, ruleId: "x" }, { a: dev, b: "someone" });
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    for (const field of ["lobby", "openEnvelope", "santaView"] as const) {
      await expect(ask(field, dev, { circleId })).rejects.toThrow("circle_not_found");
    }
    await expect(
      ask("joinCircle", dev, { circleId, token, name: "Dev", city: "Pune" }),
    ).rejects.toThrow("circle_closed");
    expect(await rowIn("Sealed", { circleId, giverId: dev })).toBeUndefined();
    expect(await rowIn("Veto", { circleId, userId: dev })).toBeUndefined();
    const { members, rules } = await ask("lobby", ira, { circleId });
    expect(members.map(({ id }) => id)).not.toContain(dev);
    expect(rules).toEqual([]);
    const row = await rowIn("Member", { circleId, userId: dev });
    expect(row).toHaveProperty("leftAt");
    expect(row).not.toHaveProperty("leavingAt");
  });

  it("keeps the organizer's seat when they are the one leaving", async () => {
    const { circleId } = await leaving(everyone, ira);
    await ask("confirmHeal", ira, { circleId, leavingId: ira });
    expect((await ask("lobby", ira, { circleId })).me).toMatchObject({
      isOrganizer: true,
      takingPart: false,
    });
    await expect(ask("openEnvelope", ira, { circleId })).rejects.toThrow("not_taking_part");
  });

  it("never disturbs someone who has already bought", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    const santa = santaOf(before, dev);
    const buyers = everyone.filter((member) => member !== dev && member !== santa).slice(0, 5);
    for (const buyer of buyers) await ask("setBought", buyer, { circleId, bought: true });
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const after = await recipientsIn(circleId, without(everyone, dev));
    for (const buyer of buyers) {
      expect(after.get(buyer)).toBe(before.get(buyer));
      expect((await ask("lobby", buyer, { circleId })).me.bought).toBe(true);
    }
  });

  it("clears the bought mark of a giver whose recipient left", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    const santa = santaOf(before, dev);
    await ask("setBought", santa, { circleId, bought: true });
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    expect((await ask("santaView", santa, { circleId })).bought).toBe(false);
  });

  it("keeps rules and vetoes through the repair", async () => {
    const { circleId } = await gather(everyone);
    await ask("setRules", ira, {
      circleId,
      rules: [
        { a: ira, b: nikhil },
        { a: alok, b: leela },
      ],
    });
    await ask("setVetoes", omkar, { circleId, vetoedIds: [alok, ira] });
    await ask("startDraw", ira, { circleId });
    await ask("leaveCircle", dev, { circleId });
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const after = await recipientsIn(circleId, without(everyone, dev));
    for (const [a, b] of [
      [ira, nikhil],
      [alok, leela],
      [omkar, alok],
      [omkar, ira],
    ]) {
      expect(after.get(a)).not.toBe(b);
      expect(after.get(b)).not.toBe(a);
    }
  });

  it("never gives anyone a person they vetoed", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    const santa = santaOf(before, dev);
    const heir = before.get(dev) as string;
    await amend("Circle", { id: circleId }, { status: "open" });
    await ask("setVetoes", santa, { circleId, vetoedIds: [heir] });
    await amend("Circle", { id: circleId }, { status: "drawn" });
    for (const member of without(without(everyone, dev), santa)) {
      await ask("setBought", member, { circleId, bought: true });
    }
    const args = { circleId, leavingId: dev, mode: "splice" };
    expect(await ask("previewHeal", ira, args)).toMatchObject({ mode: "full" });
    await ask("confirmHeal", ira, { ...args, mode: "full" });
    const after = await recipientsIn(circleId, without(everyone, dev));
    expect(after.get(santa)).not.toBe(heir);
    expect(after.get(heir)).not.toBe(santa);
    for (const member of without(everyone, dev)) {
      expect((await ask("santaView", member, { circleId })).bought).toBe(false);
    }
  });

  it("counts a decoy who kept their recipient as changed", async () => {
    const seen = new Set<boolean>();
    for (let i = 0; i < 40 && seen.size < 2; i++) {
      const { circleId, before } = await leaving(everyone, dev);
      const santa = santaOf(before, dev);
      const heir = before.get(dev) as string;
      const decoy = everyone.find((member) => ![dev, santa, heir].includes(member)) as string;
      for (const member of everyone.filter((each) => ![dev, santa, decoy].includes(each))) {
        await ask("setBought", member, { circleId, bought: true });
      }
      const preview = await ask("previewHeal", ira, { circleId, leavingId: dev });
      if (preview.mode !== "ripple") continue;
      expect(preview).toMatchObject({ notified: 2, cover: "1 in 2", weak: true });
      await ask("confirmHeal", ira, { circleId, leavingId: dev });
      expect((await receiptsIn(circleId)).at(-1)?.changedCount).toBe(2);
      seen.add((await ask("openEnvelope", santa, { circleId })).recipient.id === heir);
    }
    expect(seen.size).toBe(2);
  });

  it("repairs twice in a row and still verifies", async () => {
    const { circleId } = await leaving(everyone, dev);
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    await ask("leaveCircle", alok, { circleId });
    await ask("confirmHeal", ira, { circleId, leavingId: alok });
    await amend("Circle", { id: circleId }, { revealDate: "2020-01-01" });
    const revealed = await ask("revealPairings", leela, { circleId });
    expect(revealed.receipts.map(({ version }) => version)).toEqual([1, 2, 3]);
    expect(await verifyReveal(revealed)).toMatchObject({ ok: true });
  });

  describe("when the rules leave no valid repair", () => {
    const four = [ira, nikhil, dev, alok];
    const couple = { a: ira, b: nikhil };
    const stuck = async () => {
      const { circleId } = await gather(four);
      await ask("setRules", ira, { circleId, rules: [couple] });
      await ask("startDraw", ira, { circleId });
      await ask("leaveCircle", dev, { circleId });
      return { circleId, leavingId: dev };
    };

    it.each(["previewHeal", "confirmHeal"] as const)(
      "lets the organizer drop a rule after %s says so",
      async (operation) => {
        const args = await stuck();
        const drop = () => ask("setRules", ira, { ...args, rules: [] });
        await expect(drop()).rejects.toThrow("circle_closed");
        await expect(ask(operation, ira, args)).rejects.toThrow("no_valid_heal");
        await expect(
          ask("setRules", ira, { ...args, rules: [{ a: ira, b: alok }] }),
        ).rejects.toThrow("circle_closed");
        await drop();
        await ask("confirmHeal", ira, args);
        expect(new Set((await recipientsIn(args.circleId, without(four, dev))).values()).size).toBe(
          3,
        );
      },
    );

    it("loosens one step at a time", async () => {
      const args = await stuck();
      await expect(ask("previewHeal", ira, args)).rejects.toThrow("no_valid_heal");
      await ask("setRules", ira, { ...args, rules: [] });
      const allowSwaps = () => ask("setRules", ira, { ...args, rules: { noSwaps: false } });
      await expect(allowSwaps()).rejects.toThrow("circle_closed");
      await ask("previewHeal", ira, args);
      await expect(allowSwaps()).rejects.toThrow("circle_closed");
    });

    it("measures again when a rule goes in the meantime", async () => {
      const args = await stuck();
      cloud.beforeNext("TransactWriteItems", async () => {
        await expect(ask("previewHeal", ira, args)).rejects.toThrow("no_valid_heal");
        await ask("setRules", ira, { ...args, rules: [] });
      });
      expect(await ask("previewHeal", ira, args)).toMatchObject({ remaining: 3 });
      expect(await circleOf(args.circleId)).not.toHaveProperty("stuck");
    });

    const stuckOnVeto = async () => {
      const { circleId } = await gather(four);
      await ask("setVetoes", nikhil, { circleId, vetoedIds: [ira] });
      await ask("startDraw", ira, { circleId });
      await ask("leaveCircle", dev, { circleId });
      const args = { circleId, leavingId: dev };
      await expect(ask("previewHeal", ira, args)).rejects.toThrow("no_valid_heal");
      return args;
    };

    it("lets people loosen a veto, and closes again once a repair fits", async () => {
      const args = await stuckOnVeto();
      await expect(ask("setVetoes", nikhil, { ...args, vetoedIds: [alok] })).rejects.toThrow(
        "circle_closed",
      );
      await ask("setVetoes", nikhil, { ...args, vetoedIds: [] });
      await ask("previewHeal", ira, args);
      expect(await circleOf(args.circleId)).not.toHaveProperty("stuck");
      await expect(ask("setVetoes", nikhil, { ...args, vetoedIds: [] })).rejects.toThrow(
        "circle_closed",
      );
    });

    it("never brings a veto back after the repair it made way for", async () => {
      const args = await stuckOnVeto();
      cloud.beforeNext("TransactWriteItems", async () => {
        await ask("setVetoes", nikhil, { ...args, vetoedIds: [] });
        await ask("confirmHeal", ira, args);
      });
      await expect(ask("setVetoes", nikhil, { ...args, vetoedIds: [ira] })).rejects.toThrow(
        "circle_closed",
      );
      expect(await ask("setVetoes", nikhil, args)).toEqual({ vetoedIds: [] });
    });
  });

  it("asks before dealing again to everyone", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    const santa = santaOf(before, dev);
    const heir = before.get(dev) as string;
    await amend("PublicRule", { circleId, ruleId: "x" }, { a: santa, b: heir });
    for (const member of without(without(everyone, dev), santa)) {
      await ask("setBought", member, { circleId, bought: true });
    }
    expect(await ask("previewHeal", ira, { circleId, leavingId: dev })).toMatchObject({
      mode: "full",
    });
    await expect(ask("confirmHeal", ira, { circleId, leavingId: dev })).rejects.toThrow(
      "needs_full_redraw",
    );
    expect(await circleOf(circleId)).toMatchObject({ drawVersion: 1 });
    expect(await circleOf(circleId)).not.toHaveProperty("healing");
    await ask("confirmHeal", ira, { circleId, leavingId: dev, mode: "full" });
    expect(new Set((await recipientsIn(circleId, without(everyone, dev))).values()).size).toBe(8);
  });

  it("can be repeated after it has finished", async () => {
    const { circleId } = await leaving(everyone, dev);
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const before = await receiptsIn(circleId);
    expect(await ask("confirmHeal", ira, { circleId, leavingId: dev })).toEqual({
      status: "healing",
      version: 2,
    });
    expect(await receiptsIn(circleId)).toEqual(before);
  });

  it("unlocks and changes nothing when resealing breaks", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    cloud.failNext("Encrypt", "AccessDeniedException");
    await expect(ask("confirmHeal", ira, { circleId, leavingId: dev })).rejects.toThrow(
      "something_went_wrong",
    );
    expect(await circleOf(circleId)).not.toHaveProperty("healing");
    expect(await recipientsIn(circleId, everyone)).toEqual(before);
    expect((await noticesFor(circleId, ira)).map(({ kind }) => kind)).toContain("heal_interrupted");
    expect(await ask("confirmHeal", ira, { circleId, leavingId: dev })).toMatchObject({
      version: 3,
    });
  });

  it("belongs to the organizer, for someone who asked to go", async () => {
    const { circleId } = await leaving(everyone, dev);
    await expect(ask("confirmHeal", alok, { circleId, leavingId: dev })).rejects.toThrow(
      "organizer_only",
    );
    await expect(ask("confirmHeal", ira, { circleId, leavingId: alok })).rejects.toThrow(
      "not_leaving",
    );
  });
});

describe("confirmHeal through step functions", () => {
  beforeEach(() => {
    cloud.workflows.executions = [];
    return () => vi.unstubAllEnvs();
  });
  const useMachine = () =>
    vi.stubEnv("HEAL_SM_ARN", "arn:aws:states:ap-south-1:000000000000:stateMachine:HealCircle");

  it("starts one execution and holds a second repair back", async () => {
    const { circleId } = await leaving(everyone, dev);
    await ask("leaveCircle", alok, { circleId });
    useMachine();
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    expect(await ask("confirmHeal", ira, { circleId, leavingId: dev })).toMatchObject({
      version: 2,
    });
    expect(cloud.workflows.executions).toEqual([
      { name: `${circleId}-h2`, input: JSON.stringify({ circleId, version: 2 }), isRunning: true },
    ]);
    await expect(ask("confirmHeal", ira, { circleId, leavingId: alok })).rejects.toThrow(
      "repair_in_progress",
    );
    await expect(ask("previewHeal", ira, { circleId, leavingId: alok })).rejects.toThrow(
      "repair_in_progress",
    );
    expect(await ask("lobby", ira, { circleId })).toMatchObject({ repairing: dev, stalled: false });
    expect(await ask("lobby", leela, { circleId })).toMatchObject({
      repairing: null,
      stalled: false,
    });
  });

  it.each(["publishReceipt", "notify"] as const)(
    "lets the organizer finish a repair that died before %s",
    async (missed) => {
      const { circleId } = await leaving(everyone, dev);
      useMachine();
      await ask("confirmHeal", ira, { circleId, leavingId: dev });
      const run = { circleId, version: 2 };
      await steps.healStep(run);
      if (missed === "notify") await steps.publishReceipt(run);
      await amend("Circle", { id: circleId }, { busyUntil: 1 });
      const { members, repairing, stalled } = await ask("lobby", ira, { circleId });
      expect(members.map(({ id }) => id)).not.toContain(dev);
      expect({ repairing, stalled }).toEqual({ repairing: dev, stalled: true });
      await ask("confirmHeal", ira, { circleId, leavingId: repairing });
      expect(await ask("lobby", ira, { circleId })).toMatchObject({
        repairing: null,
        stalled: false,
      });
      expect(await receiptsIn(circleId)).toHaveLength(2);
      expect(
        (await noticesFor(circleId)).filter(({ kind }) => kind === "recipient_changed"),
      ).toHaveLength(3);
    },
  );

  it("reaches the same end when every step runs twice", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    useMachine();
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    expect((await runExecution({ repeats: 2 })).failed).toBe(false);
    const after = await recipientsIn(circleId, without(everyone, dev));
    expect(changedBetween(before, after)).toHaveLength(3);
    expect(await receiptsIn(circleId)).toHaveLength(2);
    expect(
      (await noticesFor(circleId)).filter(({ kind }) => kind === "recipient_changed"),
    ).toHaveLength(3);
  });

  it.each<Step>(["publishReceipt", "notify"])(
    "finishes the repair when %s breaks",
    async (breakAt) => {
      const { circleId } = await leaving(everyone, dev);
      useMachine();
      await ask("confirmHeal", ira, { circleId, leavingId: dev });
      expect((await runExecution({ breakAt })).failed).toBe(true);
      expect(await receiptsIn(circleId)).toHaveLength(2);
      expect(
        (await noticesFor(circleId)).filter(({ kind }) => kind === "recipient_changed"),
      ).toHaveLength(3);
      const circle = await circleOf(circleId);
      for (const field of ["staged", "unsent", "healing"]) expect(circle).not.toHaveProperty(field);
    },
  );

  it("finishes a repair that stalled before starting another", async () => {
    const { circleId } = await leaving(everyone, dev);
    await ask("leaveCircle", alok, { circleId });
    useMachine();
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    await steps.healStep({ circleId, version: 2 });
    await amend("Circle", { id: circleId }, { busyUntil: 1 });
    await ask("confirmHeal", ira, { circleId, leavingId: alok });
    await steps.healStep({ circleId, version: 3 });
    await steps.publishReceipt({ circleId, version: 3 });
    expect((await receiptsIn(circleId)).map(({ version }) => version)).toEqual([1, 2, 3]);
    const rest = without(without(everyone, dev), alok);
    expect(new Set((await recipientsIn(circleId, rest)).values())).toEqual(new Set(rest));
  });

  it("never turns a small repair into a full one by itself", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    const santa = santaOf(before, dev);
    useMachine();
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    await amend("PublicRule", { circleId, ruleId: "x" }, { a: santa, b: before.get(dev) });
    for (const member of without(without(everyone, dev), santa)) {
      await ask("setBought", member, { circleId, bought: true });
    }
    await expect(steps.healStep({ circleId, version: 2 })).rejects.toThrow("needs_full_redraw");
    expect(await recipientsIn(circleId, everyone)).toEqual(before);
  });

  it("refuses to publish before the envelopes are resealed", async () => {
    const { circleId } = await leaving(everyone, dev);
    useMachine();
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const run = { circleId, version: 2 };
    await expect(steps.publishReceipt(run)).rejects.toThrow("stale_run");
    expect(await steps.healStep(run)).toEqual({ ...run, counts: { changed: 3 } });
    expect(await steps.healStep(run)).toEqual({ ...run, counts: { changed: 3 } });
  });

  it("claims the circle for one repair at a time", async () => {
    const { circleId } = await leaving(everyone, dev);
    await ask("leaveCircle", alok, { circleId });
    useMachine();
    cloud.beforeNext("TransactWriteItems", () =>
      ask("confirmHeal", ira, { circleId, leavingId: alok }),
    );
    await expect(ask("confirmHeal", ira, { circleId, leavingId: dev })).rejects.toThrow(
      "repair_in_progress",
    );
    expect(await circleOf(circleId)).toMatchObject({
      drawVersion: 2,
      healing: { leavingId: alok },
    });
    expect(cloud.workflows.executions).toHaveLength(1);
  });

  it("waits out a run that has ended without finishing the repair", async () => {
    const { circleId } = await leaving(everyone, dev);
    useMachine();
    const args = { circleId, leavingId: dev };
    const started = await ask("confirmHeal", ira, args);
    cloud.workflows.executions[0].isRunning = false;
    expect(await ask("confirmHeal", ira, args)).toEqual(started);
    expect(cloud.workflows.executions).toHaveLength(1);
  });

  it("releases nothing when nothing is under way", async () => {
    const { circleId } = await leaving(everyone, dev);
    const [circle, notices] = [await circleOf(circleId), await noticesFor(circleId)];
    await steps.release({ circleId, version: 1 });
    expect(await circleOf(circleId)).toEqual(circle);
    expect(await noticesFor(circleId)).toEqual(notices);
  });

  it("starts nothing more once the repair is done", async () => {
    const { circleId } = await leaving(everyone, dev);
    useMachine();
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    await runExecution();
    cloud.calls = [];
    expect(await ask("confirmHeal", ira, { circleId, leavingId: dev })).toEqual({
      status: "healing",
      version: 2,
    });
    expect(cloud.calls.map(({ operation }) => operation)).not.toContain("StartExecution");
  });

  it("lets go again when the execution can't start", async () => {
    const { circleId } = await leaving(everyone, dev);
    useMachine();
    cloud.failNext("StartExecution", "StateMachineDoesNotExist");
    await expect(ask("confirmHeal", ira, { circleId, leavingId: dev })).rejects.toThrow(
      "something_went_wrong",
    );
    expect(await circleOf(circleId)).not.toHaveProperty("healing");
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    cloud.failNext("StartExecution", "StateMachineDoesNotExist");
    await expect(ask("confirmHeal", ira, { circleId, leavingId: dev })).rejects.toThrow(
      "something_went_wrong",
    );
    expect(await circleOf(circleId)).toHaveProperty("healing");
  });

  it("protects a gift bought while the repair was running", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    useMachine();
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const buyers = everyone
      .filter((member) => member !== dev && member !== santaOf(before, dev))
      .slice(0, 5);
    cloud.beforeNext("Encrypt", () =>
      Promise.all(buyers.map((buyer) => ask("setBought", buyer, { circleId, bought: true }))),
    );
    await steps.healStep({ circleId, version: 2 });
    const after = await recipientsIn(circleId, without(everyone, dev));
    for (const buyer of buyers) expect(after.get(buyer)).toBe(before.get(buyer));
  });

  it("ignores steps from a repair that was dropped", async () => {
    const { circleId, before } = await leaving(everyone, dev);
    useMachine();
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const run = { circleId, version: 2 };
    cloud.beforeNext("Encrypt", () => steps.release(run));
    await expect(steps.healStep(run)).rejects.toThrow("stale_run");
    await expect(steps.publishReceipt({ circleId, version: 1 })).rejects.toThrow("stale_run");
    expect(await recipientsIn(circleId, everyone)).toEqual(before);
  });
});
