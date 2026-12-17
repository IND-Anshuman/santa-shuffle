import { describe, expect, it, vi } from "vitest";
import { verifyReveal } from "../../shared/receipt";
import {
  alok,
  amend,
  ask,
  circleOf,
  cloud,
  dev,
  drawn,
  everyone,
  gather,
  ira,
  leela,
  nameOf,
  nikhil,
  noticesFor,
  omkar,
  recipientsIn,
  rowIn,
  startCloud,
  write,
} from "../support/circle";
import { steps } from "../support/machine";

startCloud();

const five = [ira, nikhil, dev, alok, leela];

async function onRevealDay(members = five) {
  const { circleId } = await gather(members);
  await ask("setRules", ira, { circleId, rules: [{ a: ira, b: nikhil }] });
  await ask("setVetoes", dev, { circleId, vetoedIds: [alok] });
  await ask("startDraw", ira, { circleId });
  const recipients = await recipientsIn(circleId, members);
  await amend("Circle", { id: circleId }, { revealDate: "2020-01-01" });
  return { circleId, recipients };
}

describe("revealPairings", () => {
  it("opens every pairing and verifies against the receipt", async () => {
    const { circleId, recipients } = await onRevealDay();
    const revealed = await ask("revealPairings", dev, { circleId });
    expect(new Map(revealed.pairs.map(({ giver, recipient }) => [giver, recipient]))).toEqual(
      recipients,
    );
    expect(await verifyReveal(revealed)).toEqual({ ok: true, checks: expect.anything() });
    expect((await circleOf(circleId)).status).toBe("revealed");
  });

  it("gives each person only their own vetoes and rules", async () => {
    const { circleId } = await onRevealDay();
    const seenBy = async (viewer: string) => {
      const { ownVetoes, publicRules } = await ask("revealPairings", viewer, { circleId });
      return { vetoes: ownVetoes, rules: publicRules.map(({ a, b }) => [a, b].sort()) };
    };
    const couple = [ira, nikhil].sort();
    expect(await seenBy(dev)).toEqual({ vetoes: [{ a: dev, b: alok }], rules: [] });
    expect(await seenBy(alok)).toEqual({ vetoes: [], rules: [] });
    expect(await seenBy(nikhil)).toEqual({ vetoes: [], rules: [couple] });
    expect(await seenBy(ira)).toEqual({ vetoes: [], rules: [couple] });
  });

  it("shows the organizer rules about other people, and names everyone", async () => {
    const { circleId } = await gather(five);
    await ask("setRules", ira, { circleId, rules: [{ a: dev, b: alok }] });
    await ask("startDraw", ira, { circleId });
    await amend("Circle", { id: circleId }, { revealDate: "2020-01-01" });
    for (const [viewer, count] of [
      [ira, 1],
      [dev, 1],
      [alok, 1],
      [leela, 0],
    ] as const) {
      expect((await ask("revealPairings", viewer, { circleId })).publicRules).toHaveLength(count);
    }
    const { members } = await ask("revealPairings", dev, { circleId });
    expect(new Map(members.map(({ id, name }) => [id, name]))).toEqual(
      new Map(five.map((id) => [id, nameOf(id)])),
    );
    expect((await ask("lobby", dev, { circleId })).revealOpen).toBe(true);
  });

  it("waits for midnight where the organizer lives", async () => {
    const { circleId } = await drawn(five, { revealTz: "Asia/Kolkata" });
    await amend("Circle", { id: circleId }, { revealDate: "2031-12-24" });
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2031-12-23T18:29:59Z") });
    await expect(ask("revealPairings", ira, { circleId })).rejects.toThrow("too_early");
    expect((await ask("lobby", ira, { circleId })).revealOpen).toBe(false);
    vi.setSystemTime(new Date("2031-12-23T18:30:00Z"));
    expect((await ask("lobby", ira, { circleId })).revealOpen).toBe(true);
    expect((await ask("revealPairings", ira, { circleId })).pairs).toHaveLength(5);
  });

  it("turns red when a sealed row was edited by hand", async () => {
    const { circleId } = await onRevealDay();
    const row = (await rowIn("Sealed", { circleId, giverId: dev })) as { sealed: Uint8Array };
    const sealed = Uint8Array.from(row.sealed);
    sealed[sealed.length - 1] ^= 1;
    await write("Sealed", { ...row, sealed });
    const revealed = await ask("revealPairings", alok, { circleId });
    expect(revealed.pairs.find(({ giver }) => giver === dev)).toEqual({
      giver: dev,
      recipient: "",
      salt: "",
    });
    expect(await verifyReveal(revealed)).toMatchObject({ ok: false, failedAt: "rootMatches" });
  });

  it("turns red when two sealed rows were swapped", async () => {
    const { circleId } = await onRevealDay();
    const [one, two] = [
      await rowIn("Sealed", { circleId, giverId: dev }),
      await rowIn("Sealed", { circleId, giverId: alok }),
    ];
    await write("Sealed", { ...one, sealed: two?.sealed });
    await write("Sealed", { ...two, sealed: one?.sealed });
    expect((await verifyReveal(await ask("revealPairings", leela, { circleId }))).ok).toBe(false);
  });

  it("doesn't mistake an outage for tampering", async () => {
    const { circleId } = await onRevealDay();
    cloud.failNext("Decrypt", "AccessDeniedException");
    await expect(ask("revealPairings", alok, { circleId })).rejects.toThrow("something_went_wrong");
  });

  it("can be asked again by everyone", async () => {
    const { circleId } = await onRevealDay();
    const answers = await Promise.all(
      five.map((member) => ask("revealPairings", member, { circleId })),
    );
    expect(new Set(answers.map(({ receipts }) => receipts[0].root)).size).toBe(1);
  });

  it("closes the circle for good", async () => {
    const { circleId } = await onRevealDay();
    await ask("revealPairings", dev, { circleId });
    await expect(ask("leaveCircle", dev, { circleId })).rejects.toThrow("circle_closed");
    await expect(ask("setBought", dev, { circleId, bought: true })).rejects.toThrow(
      "circle_closed",
    );
    await expect(ask("startDraw", ira, { circleId })).rejects.toThrow("already_drawn");
    await expect(ask("confirmHeal", ira, { circleId, leavingId: dev })).rejects.toThrow(
      "circle_closed",
    );
    await expect(ask("openEnvelope", dev, { circleId })).resolves.toBeDefined();
  });

  it("finishes a repair that only had people left to tell", async () => {
    const { circleId } = await drawn(everyone);
    await ask("leaveCircle", dev, { circleId });
    vi.stubEnv("HEAL_SM_ARN", "arn:aws:states:ap-south-1:000000000000:stateMachine:HealCircle");
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const run = { circleId, version: 2 };
    await steps.healStep(run);
    await steps.publishReceipt(run);
    await amend("Circle", { id: circleId }, { busyUntil: 1, revealDate: "2020-01-01" });
    expect(await verifyReveal(await ask("revealPairings", leela, { circleId }))).toMatchObject({
      ok: true,
    });
    expect(await ask("lobby", ira, { circleId })).toMatchObject({
      circle: { status: "revealed" },
      repairing: null,
      stalled: false,
    });
    const told = (await noticesFor(circleId)).filter(({ kind }) => kind === "recipient_changed");
    expect(told.length).toBeGreaterThan(0);
  });

  it("waits for a running repair but not for a stalled one", async () => {
    const { circleId } = await onRevealDay();
    const healing = { version: 2, leavingId: dev, mode: "ripple" };
    const soon = Math.floor(Date.now() / 1000) + 30;
    await amend("Circle", { id: circleId }, { healing, drawVersion: 2, busyUntil: soon });
    await expect(ask("revealPairings", alok, { circleId })).rejects.toThrow("repair_in_progress");
    await amend("Circle", { id: circleId }, { busyUntil: 1 });
    expect(await verifyReveal(await ask("revealPairings", alok, { circleId }))).toMatchObject({
      ok: true,
    });
    expect(await circleOf(circleId)).not.toHaveProperty("healing");
  });

  it("finishes a repair that died after resealing", async () => {
    const { circleId } = await onRevealDay([...five, omkar]);
    await ask("leaveCircle", leela, { circleId });
    vi.stubEnv("HEAL_SM_ARN", "arn:aws:states:ap-south-1:000000000000:stateMachine:HealCircle");
    await ask("confirmHeal", ira, { circleId, leavingId: leela });
    vi.unstubAllEnvs();
    await steps.healStep({ circleId, version: 2 });
    await expect(ask("revealPairings", alok, { circleId })).rejects.toThrow("repair_in_progress");
    await amend("Circle", { id: circleId }, { busyUntil: 1 });
    const revealed = await ask("revealPairings", alok, { circleId });
    expect(revealed.receipts).toHaveLength(2);
    expect(await verifyReveal(revealed)).toMatchObject({ ok: true });
  });

  it("stays shut before the draw and to strangers", async () => {
    const open = await gather(five);
    await amend("Circle", { id: open.circleId }, { revealDate: "2020-01-01" });
    await expect(ask("revealPairings", dev, { circleId: open.circleId })).rejects.toThrow(
      "not_drawn_yet",
    );
    const { circleId } = await onRevealDay();
    await expect(ask("revealPairings", omkar, { circleId })).rejects.toThrow("circle_not_found");
  });
});
