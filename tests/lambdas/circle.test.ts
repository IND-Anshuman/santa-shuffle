import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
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
  inDays,
  ira,
  leela,
  nikhil,
  noticesFor,
  omkar,
  PLANS,
  rowIn,
  rowsIn,
  startCloud,
} from "../support/circle";

startCloud();

const five = [ira, nikhil, dev, alok, leela];

describe("createCircle", () => {
  it("opens a circle its organizer can read", async () => {
    const { circleId, inviteToken } = await ask("createCircle", ira, PLANS);
    expect(await circleOf(circleId)).toMatchObject({
      __typename: "Circle",
      name: "Santa Shuffle",
      budgetMin: 500,
      budgetMax: 1500,
      currency: "INR",
      revealDate: PLANS.revealDate,
      revealTz: "Asia/Kolkata",
      shipByDays: 7,
      status: "open",
      noSwaps: true,
      healMode: "ripple",
      drawVersion: 0,
      organizerId: ira,
      memberIds: [ira],
      createdAt: expect.stringMatching(/Z$/),
      updatedAt: expect.stringMatching(/Z$/),
    });
    expect(inviteToken).toMatch(/^[\w-]{22}$/);
  });

  it("keeps only a hash of the invite", async () => {
    const { circleId, inviteToken } = await ask("createCircle", ira, PLANS);
    const row = await circleOf(circleId);
    expect(row.inviteTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain(inviteToken);
  });

  it("expires thirty days after the reveal", async () => {
    const { circleId } = await ask("createCircle", ira, PLANS);
    const { expiresAt } = await circleOf(circleId);
    expect(expiresAt).toBe(Date.parse(`${PLANS.revealDate}T00:00:00Z`) / 1000 + 30 * 86_400);
  });

  it("accepts a circle with no budget", async () => {
    const { circleId } = await ask("createCircle", ira, {
      ...PLANS,
      budgetMin: null,
      budgetMax: undefined,
    });
    expect((await ask("lobby", ira, { circleId })).circle).toMatchObject({
      budgetMin: null,
      budgetMax: null,
    });
  });

  it("tidies the name and currency", async () => {
    const { circleId } = await ask("createCircle", ira, {
      ...PLANS,
      name: "  Diwali \n\t crew ",
      currency: " inr",
    });
    expect(await circleOf(circleId)).toMatchObject({ name: "Diwali crew", currency: "INR" });
  });

  it("takes today in the organizer's own time zone", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-17T20:00:00Z") });
    const today = { ...PLANS, revealDate: "2026-12-18", revealTz: "Asia/Kolkata" };
    await expect(ask("createCircle", ira, today)).resolves.toBeDefined();
    await expect(ask("createCircle", ira, { ...today, revealDate: "2026-12-17" })).rejects.toThrow(
      "invalid_reveal_date",
    );
  });

  it.each([
    ["the longest name", { name: "x".repeat(80) }],
    ["a free gift", { budgetMin: 0, budgetMax: 0 }],
    ["the largest budget", { budgetMax: 2_147_483_647 }],
    ["a reveal today", { revealDate: inDays(0), revealTz: "UTC" }],
  ])("accepts %s", async (_, change) => {
    await expect(ask("createCircle", ira, { ...PLANS, ...change })).resolves.toBeDefined();
  });

  it.each([
    ["invalid_budget", { budgetMax: 2_147_483_648 }],
    ["invalid_budget", { budgetMin: 10.5 }],
    ["invalid_name", { name: 5 }],
    ["invalid_name", { name: "   " }],
    ["invalid_name", { name: "​" }],
    ["invalid_name", { name: "x".repeat(81) }],
    ["invalid_budget", { budgetMin: -1 }],
    ["invalid_budget", { budgetMin: 900, budgetMax: 100 }],
    ["invalid_currency", { currency: "rupees" }],
    ["invalid_time_zone", { revealTz: "Asia/Nowhere" }],
    ["invalid_reveal_date", { revealDate: "2026-02-30" }],
    ["invalid_reveal_date", { revealDate: "2026-12-24Z" }],
    ["invalid_reveal_date", { revealDate: inDays(-3) }],
    ["invalid_reveal_date", { revealDate: inDays(400) }],
  ])("refuses with %s for %j", async (code, change) => {
    await expect(ask("createCircle", ira, { ...PLANS, ...change })).rejects.toThrow(code);
  });
});

describe("joinCircle", () => {
  it("adds a person with their name and city", async () => {
    const { circleId, token } = await gather([ira]);
    const joined = await ask("joinCircle", dev, { circleId, token, name: "Dev", city: "Surat" });
    expect(joined).toEqual({ circleId, joined: true });
    expect(await rowIn("Member", { circleId, userId: dev })).toMatchObject({
      name: "Dev",
      city: "Surat",
    });
    expect((await circleOf(circleId)).memberIds).toEqual([ira, dev]);
  });

  it("keeps joiners in names that need joiners", async () => {
    const { circleId, token } = await gather([ira]);
    const name = "ശ്രീ‍ജ";
    await ask("joinCircle", dev, { circleId, token, name, city: "Kochi" });
    expect(await rowIn("Member", { circleId, userId: dev })).toMatchObject({ name });
  });

  it("updates details when repeated, without a second seat", async () => {
    const { circleId, token } = await gather([ira, dev]);
    const before = await rowIn("Member", { circleId, userId: dev });
    await ask("joinCircle", dev, { circleId, token, name: "Dev P", city: "Goa" });
    expect(await rowIn("Member", { circleId, userId: dev })).toEqual({
      ...before,
      name: "Dev P",
      city: "Goa",
    });
    expect((await circleOf(circleId)).memberIds).toEqual([ira, dev]);
  });

  it("answers a wrong token and an unknown circle alike", async () => {
    const { circleId, token } = await gather([ira]);
    const person = { name: "Dev", city: "Pune" };
    await expect(
      ask("joinCircle", dev, { circleId, token: `${token}x`, ...person }),
    ).rejects.toThrow("invite_invalid");
    await expect(
      ask("joinCircle", dev, { circleId: randomUUID(), token, ...person }),
    ).rejects.toThrow("invite_invalid");
  });

  it("closes the invite once the draw has run", async () => {
    const { circleId, token } = await drawn(five);
    await expect(
      ask("joinCircle", omkar, { circleId, token, name: "Omkar", city: "Pune" }),
    ).rejects.toThrow("circle_closed");
  });

  it("stops at forty people", async () => {
    const { circleId, token } = await gather([ira]);
    const memberIds = [ira, ...Array.from({ length: 38 }, () => randomUUID())];
    await amend("Circle", { id: circleId }, { memberIds });
    await ask("joinCircle", dev, { circleId, token, name: "Dev", city: "Pune" });
    await expect(
      ask("joinCircle", alok, { circleId, token, name: "Alok", city: "Pune" }),
    ).rejects.toThrow("circle_full");
  });

  it("lets a crowd join at once without losing anyone", async () => {
    const { circleId, token } = await gather([ira]);
    const crowd = Array.from({ length: 12 }, () => randomUUID());
    await Promise.all(
      crowd.map((person) =>
        ask("joinCircle", person, { circleId, token, name: "Guest", city: "Pune" }),
      ),
    );
    expect(new Set((await circleOf(circleId)).memberIds as string[])).toEqual(
      new Set([ira, ...crowd]),
    );
  });

  it("seats one person once, and nobody past the last seat", async () => {
    const { circleId, token } = await gather([ira]);
    const join = (person: string) =>
      ask("joinCircle", person, { circleId, token, name: "Guest", city: "Pune" });
    cloud.beforeNext("TransactWriteItems", () => join(dev));
    await join(dev);
    expect((await circleOf(circleId)).memberIds).toEqual([ira, dev]);
    const memberIds = [ira, ...Array.from({ length: 38 }, () => randomUUID())];
    await amend("Circle", { id: circleId }, { memberIds });
    cloud.beforeNext("TransactWriteItems", () => join(alok));
    await expect(join(dev)).rejects.toThrow("circle_full");
    expect((await circleOf(circleId)).memberIds).toHaveLength(40);
  });

  it("waits out a write conflict", async () => {
    const { circleId, token } = await gather([ira]);
    cloud.failNext("TransactWriteItems", "TransactionCanceledException", {
      CancellationReasons: [{ Code: "TransactionConflict" }, { Code: "None" }],
    });
    await ask("joinCircle", dev, { circleId, token, name: "Dev", city: "Pune" });
    expect((await circleOf(circleId)).memberIds).toContain(dev);
  });

  it("won't update details once the draw has started", async () => {
    const { circleId, token } = await gather(five);
    cloud.beforeNext("TransactWriteItems", () =>
      amend("Circle", { id: circleId }, { status: "drawing" }),
    );
    await expect(
      ask("joinCircle", dev, { circleId, token, name: "Dev P", city: "Goa" }),
    ).rejects.toThrow("circle_closed");
    expect(await rowIn("Member", { circleId, userId: dev })).toMatchObject({
      name: "Dev",
      city: "Pune",
    });
  });

  it.each([
    ["invalid_name", { name: "" }],
    ["invalid_city", { city: " " }],
  ])("refuses with %s", async (code, change) => {
    const { circleId, token } = await gather([ira]);
    await expect(
      ask("joinCircle", dev, { circleId, token, name: "Dev", city: "Pune", ...change }),
    ).rejects.toThrow(code);
  });
});

describe("leaveCircle", () => {
  it("leaves no mark on someone a repair has just let go", async () => {
    const { circleId } = await drawn(everyone);
    cloud.beforeNext("TransactWriteItems", async () => {
      await ask("leaveCircle", dev, { circleId });
      await ask("confirmHeal", ira, { circleId, leavingId: dev });
    });
    expect(await ask("leaveCircle", dev, { circleId })).toEqual({ left: true, leaving: false });
    expect(await rowIn("Member", { circleId, userId: dev })).not.toHaveProperty("leavingAt");
  });

  it("removes every trace of someone who leaves before the draw", async () => {
    const { circleId } = await gather(five);
    await ask("setRules", ira, {
      circleId,
      rules: [
        { a: dev, b: alok },
        { a: nikhil, b: alok },
      ],
    });
    await ask("setVetoes", dev, { circleId, vetoedIds: [leela] });
    expect(await ask("leaveCircle", dev, { circleId })).toEqual({ left: true, leaving: false });
    expect((await circleOf(circleId)).memberIds).toEqual([ira, nikhil, alok, leela]);
    expect(await rowIn("Member", { circleId, userId: dev })).toBeUndefined();
    expect(await rowIn("Veto", { circleId, userId: dev })).toBeUndefined();
    expect(JSON.stringify(await rowsIn("PublicRule", circleId))).not.toContain(dev);
    expect(await rowsIn("PublicRule", circleId)).toHaveLength(1);
  });

  it("removes rules from either side of a pair", async () => {
    const { circleId } = await gather(five);
    const [first, , middle, , last] = [...five].sort();
    await ask("setRules", ira, {
      circleId,
      rules: [
        { a: first, b: middle },
        { a: last, b: middle },
      ],
    });
    await ask("leaveCircle", middle, { circleId });
    expect(await rowsIn("PublicRule", circleId)).toEqual([]);
  });

  it("can be repeated", async () => {
    const { circleId } = await gather([ira, dev]);
    await ask("leaveCircle", dev, { circleId });
    expect(await ask("leaveCircle", dev, { circleId })).toEqual({ left: true, leaving: false });
  });

  it("lets the organizer stop playing but keep the circle", async () => {
    const { circleId } = await gather([ira, dev]);
    await ask("leaveCircle", ira, { circleId });
    const lobby = await ask("lobby", ira, { circleId });
    expect(lobby.me).toEqual({
      isOrganizer: true,
      takingPart: false,
      leaving: false,
      bought: false,
      shipped: false,
      received: false,
    });
    expect(lobby.members.map(({ id }) => id)).toEqual([dev]);
  });

  it("removes the right person when two leave together", async () => {
    const { circleId } = await gather(five);
    await Promise.all(
      [nikhil, dev, alok].map((person) => ask("leaveCircle", person, { circleId })),
    );
    expect((await circleOf(circleId)).memberIds).toEqual([ira, leela]);
  });

  it("asks the organizer to repair when the draw has run", async () => {
    const { circleId } = await drawn(five);
    expect(await ask("leaveCircle", dev, { circleId })).toEqual({ left: false, leaving: true });
    const asked = await rowIn("Member", { circleId, userId: dev });
    expect(await ask("leaveCircle", dev, { circleId })).toEqual({ left: false, leaving: true });
    expect(await rowIn("Member", { circleId, userId: dev })).toEqual(asked);
    expect((await circleOf(circleId)).memberIds).toContain(dev);
    const told = (await noticesFor(circleId)).filter(({ kind }) => kind === "member_leaving");
    expect(told).toHaveLength(1);
    expect(told[0].owner).toBe(ira);
  });

  it("waits while a draw is running", async () => {
    const { circleId } = await gather(five);
    await amend("Circle", { id: circleId }, { status: "drawing" });
    await expect(ask("leaveCircle", dev, { circleId })).rejects.toThrow("draw_in_progress");
  });

  it("has nothing to ask for an organizer who isn't playing", async () => {
    const { circleId } = await gather(five);
    await ask("leaveCircle", ira, { circleId });
    await ask("startDraw", ira, { circleId });
    await expect(ask("leaveCircle", ira, { circleId })).rejects.toThrow("not_taking_part");
    await expect(ask("setBought", ira, { circleId, bought: true })).rejects.toThrow(
      "not_taking_part",
    );
  });

  it("stops asking once the pairings are out", async () => {
    const { circleId } = await drawn(five);
    cloud.beforeNext("TransactWriteItems", () =>
      amend("Circle", { id: circleId }, { status: "revealed" }),
    );
    await expect(ask("leaveCircle", dev, { circleId })).rejects.toThrow("circle_closed");
    expect(await rowIn("Member", { circleId, userId: dev })).not.toHaveProperty("leavingAt");
  });
});

describe("a draw that starts at the same moment", () => {
  it("keeps a newcomer out", async () => {
    const { circleId, token } = await gather(five);
    cloud.beforeNext("TransactWriteItems", () => ask("startDraw", ira, { circleId }));
    await expect(
      ask("joinCircle", omkar, { circleId, token, name: "Omkar", city: "Pune" }),
    ).rejects.toThrow("circle_closed");
    expect((await circleOf(circleId)).memberIds).toEqual(five);
    expect(await rowIn("Member", { circleId, userId: omkar })).toBeUndefined();
  });

  it.each([
    ["leaveCircle", dev, {}],
    ["leaveCircle", ira, {}],
    ["setRules", ira, { rules: [{ a: dev, b: alok }] }],
    ["setVetoes", dev, { vetoedIds: [alok] }],
  ] as const)("holds back %s", async (field, caller, args) => {
    const { circleId } = await gather(five);
    const before = await Promise.all(
      (["Member", "PublicRule", "Veto"] as const).map((table) => rowsIn(table, circleId)),
    );
    cloud.beforeNext("TransactWriteItems", () =>
      amend("Circle", { id: circleId }, { status: "drawing", drawVersion: 1 }),
    );
    await expect(ask(field, caller, { circleId, ...args })).rejects.toThrow("draw_in_progress");
    const after = await Promise.all(
      (["Member", "PublicRule", "Veto"] as const).map((table) => rowsIn(table, circleId)),
    );
    expect(after).toEqual(before);
  });
});

describe("setBought", () => {
  it("locks and unlocks", async () => {
    const { circleId } = await drawn(five);
    expect(await ask("setBought", dev, { circleId, bought: true })).toEqual({ bought: true });
    expect((await ask("lobby", dev, { circleId })).me.bought).toBe(true);
    const marked = await rowIn("Member", { circleId, userId: dev });
    expect(await ask("setBought", dev, { circleId, bought: true })).toEqual({ bought: true });
    expect(await rowIn("Member", { circleId, userId: dev })).toEqual(marked);
    expect(await ask("setBought", dev, { circleId, bought: false })).toEqual({ bought: false });
    expect(await rowIn("Member", { circleId, userId: dev })).not.toHaveProperty("boughtAt");
  });

  it("needs a draw and a seat", async () => {
    const open = await gather(five);
    await expect(ask("setBought", dev, { circleId: open.circleId, bought: true })).rejects.toThrow(
      "not_drawn_yet",
    );
    const { circleId } = await drawn(five);
    await expect(ask("setBought", omkar, { circleId, bought: true })).rejects.toThrow(
      "circle_not_found",
    );
  });

  it("isn't recorded for someone a repair has just removed", async () => {
    const { circleId } = await drawn(five);
    cloud.beforeNext("TransactWriteItems", () =>
      amend("Member", { circleId, userId: dev }, { leftAt: new Date().toISOString() }),
    );
    await expect(ask("setBought", dev, { circleId, bought: true })).rejects.toThrow(
      "not_taking_part",
    );
    expect(await rowIn("Member", { circleId, userId: dev })).not.toHaveProperty("boughtAt");
  });

  it("won't mark a gift for someone the giver no longer has", async () => {
    const { circleId } = await drawn(everyone);
    const seen = new Map<string, number>();
    for (const member of everyone) {
      seen.set(member, (await ask("santaView", member, { circleId })).version);
    }
    await ask("leaveCircle", dev, { circleId });
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    const told = (await noticesFor(circleId)).filter(({ kind }) => kind === "recipient_changed");
    const resealed = told.map(({ owner }) => owner);
    for (const member of everyone.filter((each) => each !== dev)) {
      const mark = ask("setBought", member, { circleId, bought: true, version: seen.get(member) });
      if (!resealed.includes(member)) await expect(mark).resolves.toEqual({ bought: true });
      else await expect(mark).rejects.toThrow("envelope_changed");
    }
    const { version, bought } = await ask("santaView", resealed[0], { circleId });
    expect(bought).toBe(false);
    expect(await ask("setBought", resealed[0], { circleId, bought: true, version })).toEqual({
      bought: true,
    });
    await expect(
      ask("setBought", resealed[0], { circleId, bought: false, version: seen.get(resealed[0]) }),
    ).rejects.toThrow("envelope_changed");
    expect((await ask("santaView", resealed[0], { circleId })).bought).toBe(true);
  });

  it("notices an envelope resealed while the tap was on its way", async () => {
    const { circleId } = await drawn(five);
    const { version } = await ask("santaView", dev, { circleId });
    cloud.beforeNext("TransactWriteItems", () =>
      amend("Member", { circleId, userId: dev }, { resealed: version + 1 }),
    );
    await expect(ask("setBought", dev, { circleId, bought: true, version })).rejects.toThrow(
      "envelope_changed",
    );
    expect(await rowIn("Member", { circleId, userId: dev })).not.toHaveProperty("boughtAt");
  });

  it("is never shown to anyone else", async () => {
    const { circleId } = await drawn(five);
    const before = await ask("lobby", ira, { circleId });
    await ask("setBought", dev, { circleId, bought: true });
    expect(await ask("lobby", ira, { circleId })).toEqual(before);
  });
});

describe("setRules", () => {
  it("replaces the whole set", async () => {
    const { circleId } = await gather(five);
    await ask("setRules", ira, {
      circleId,
      rules: [
        { a: dev, b: alok },
        { a: nikhil, b: leela },
      ],
    });
    const saved = await ask("setRules", ira, {
      circleId,
      rules: [
        { a: alok, b: dev },
        { a: ira, b: dev },
      ],
    });
    const pairs = saved.pairs.map(({ a, b }) => [a, b].sort().join()).sort();
    expect(pairs).toEqual([[alok, dev].sort().join(), [ira, dev].sort().join()].sort());
    expect(await rowsIn("PublicRule", circleId)).toHaveLength(2);
  });

  it("takes a json string as well", async () => {
    const { circleId } = await gather(five);
    const rules = JSON.stringify({
      pairs: [{ a: dev, b: alok }],
      noSwaps: false,
      healMode: "splice",
    });
    expect(await ask("setRules", ira, { circleId, rules })).toMatchObject({
      noSwaps: false,
      healMode: "splice",
    });
    expect((await ask("lobby", ira, { circleId })).circle).toMatchObject({
      noSwaps: false,
      healMode: "splice",
    });
  });

  it("leaves what isn't mentioned", async () => {
    const { circleId } = await gather(five);
    await ask("setRules", ira, {
      circleId,
      rules: { pairs: [{ a: dev, b: alok }], noSwaps: false },
    });
    await ask("setRules", ira, { circleId, rules: { healMode: "full" } });
    const { circle, rules } = await ask("lobby", ira, { circleId });
    expect(circle).toMatchObject({ noSwaps: false, healMode: "full" });
    expect(rules).toHaveLength(1);
  });

  it("saves more rules than one transaction holds", async () => {
    const guests = Array.from({ length: 17 }, () => randomUUID());
    const { circleId } = await gather([ira, ...guests]);
    const rules = guests.flatMap((a, i) => guests.slice(i + 1).map((b) => ({ a, b })));
    expect(rules.length).toBeGreaterThan(100);
    await ask("setRules", ira, { circleId, rules });
    expect(await rowsIn("PublicRule", circleId)).toHaveLength(rules.length);
    await ask("setRules", ira, { circleId, rules: [] });
    expect(await rowsIn("PublicRule", circleId)).toHaveLength(0);
  });

  it("reopens a failed circle", async () => {
    const { circleId } = await gather(five);
    await amend("Circle", { id: circleId }, { status: "failed", trouble: "stuck" });
    await ask("setRules", ira, { circleId, rules: [] });
    expect(await ask("lobby", ira, { circleId })).toMatchObject({
      circle: { status: "open" },
      trouble: null,
    });
    expect(await circleOf(circleId)).not.toHaveProperty("trouble");
  });

  it("doesn't rewrite rules that stay", async () => {
    const { circleId } = await gather(five);
    await ask("setRules", ira, {
      circleId,
      rules: [
        { a: dev, b: alok },
        { a: ira, b: nikhil },
      ],
    });
    cloud.calls = [];
    await ask("setRules", ira, { circleId, rules: [{ a: dev, b: alok }] });
    const [{ input }] = cloud.calls.filter(({ operation }) => operation === "TransactWriteItems");
    expect((input.TransactItems as object[]).map((item) => Object.keys(item)[0])).toEqual([
      "Update",
      "Delete",
    ]);
  });

  it("keeps the rules as they are once the draw has run", async () => {
    const { circleId } = await gather(everyone);
    const [couple, others] = [
      { a: dev, b: alok },
      { a: ira, b: nikhil },
    ];
    await ask("setRules", ira, { circleId, rules: [couple, others] });
    await ask("startDraw", ira, { circleId });
    await ask("leaveCircle", omkar, { circleId });
    await ask("previewHeal", ira, { circleId, leavingId: omkar });
    for (const rules of [
      [],
      [couple],
      [couple, others, { a: ira, b: leela }],
      { noSwaps: false },
    ]) {
      await expect(ask("setRules", ira, { circleId, rules })).rejects.toThrow("circle_closed");
    }
    await ask("setRules", ira, {
      circleId,
      rules: { pairs: [others, couple], noSwaps: true, healMode: "splice" },
    });
    const { circle, rules } = await ask("lobby", ira, { circleId });
    expect(circle).toMatchObject({ status: "drawn", healMode: "splice", noSwaps: true });
    expect(rules).toHaveLength(2);
  });

  it("won't forbid swaps once the draw has run", async () => {
    const { circleId } = await gather(five);
    await ask("setRules", ira, { circleId, rules: { noSwaps: false } });
    await ask("startDraw", ira, { circleId });
    await expect(ask("setRules", ira, { circleId, rules: { noSwaps: true } })).rejects.toThrow(
      "circle_closed",
    );
    expect((await ask("lobby", ira, { circleId })).circle.noSwaps).toBe(false);
  });

  it("forgets rules about people who are gone", async () => {
    const { circleId } = await gather(everyone);
    const kept = { a: alok, b: leela };
    await ask("setRules", ira, { circleId, rules: [{ a: dev, b: nikhil }, kept] });
    await ask("startDraw", ira, { circleId });
    await ask("leaveCircle", dev, { circleId });
    await ask("confirmHeal", ira, { circleId, leavingId: dev });
    expect((await ask("lobby", ira, { circleId })).rules).toHaveLength(1);
    const saved = await ask("setRules", ira, { circleId, rules: { healMode: "splice" } });
    expect(saved.pairs).toEqual([expect.objectContaining({ a: [alok, leela].sort()[0] })]);
    expect(await ask("setRules", ira, { circleId, rules: saved })).toEqual(saved);
  });

  it("is closed once the pairings are out", async () => {
    const { circleId } = await drawn(five);
    await amend("Circle", { id: circleId }, { status: "revealed" });
    await expect(ask("setRules", ira, { circleId, rules: [] })).rejects.toThrow("circle_closed");
  });

  it("keeps both changes when two tabs save at once", async () => {
    const { circleId } = await gather(five);
    cloud.beforeNext("TransactWriteItems", () =>
      ask("setRules", ira, { circleId, rules: { noSwaps: false } }),
    );
    expect(await ask("setRules", ira, { circleId, rules: { healMode: "full" } })).toMatchObject({
      noSwaps: false,
      healMode: "full",
    });
    expect((await ask("lobby", ira, { circleId })).circle).toMatchObject({
      noSwaps: false,
      healMode: "full",
    });
  });

  it("ends with one whole set of pairs when two tabs save at once", async () => {
    const { circleId } = await gather(five);
    await ask("setRules", ira, { circleId, rules: [{ a: dev, b: alok }] });
    cloud.beforeNext("TransactWriteItems", () =>
      ask("setRules", ira, { circleId, rules: [{ a: ira, b: leela }] }),
    );
    const { pairs } = await ask("setRules", ira, {
      circleId,
      rules: [
        { a: dev, b: alok },
        { a: ira, b: nikhil },
      ],
    });
    expect(pairs).toHaveLength(2);
    expect((await ask("lobby", ira, { circleId })).rules).toEqual(expect.arrayContaining(pairs));
    expect(await rowsIn("PublicRule", circleId)).toHaveLength(2);
  });

  it("belongs to the organizer", async () => {
    const { circleId } = await gather(five);
    await expect(ask("setRules", dev, { circleId, rules: [] })).rejects.toThrow("organizer_only");
    await expect(ask("setRules", omkar, { circleId, rules: [] })).rejects.toThrow(
      "circle_not_found",
    );
  });

  it.each([
    ["text that isn't json", "invalid_rules", "not json"],
    ["nothing", "invalid_rules", null],
    ["a number", "invalid_rules", 5],
    ["a person paired with themselves", "invalid_rules", [{ a: ira, b: ira }]],
    ["a stranger first", "invalid_rules", [{ a: omkar, b: ira }]],
    ["a stranger second", "invalid_rules", [{ a: ira, b: omkar }]],
    ["an empty pair", "invalid_rules", [null]],
    ["pairs that aren't a list", "invalid_rules", { pairs: "all" }],
    ["no-swaps that isn't yes or no", "invalid_rules", { noSwaps: "yes" }],
    ["an unknown heal mode", "invalid_heal_mode", { healMode: "shuffle" }],
  ])("refuses %s", async (_, code, rules) => {
    const { circleId } = await gather(five);
    await expect(ask("setRules", ira, { circleId, rules })).rejects.toThrow(code);
  });
});

describe("setVetoes", () => {
  it("returns the caller's own choices and nobody else's", async () => {
    const { circleId } = await gather(five);
    expect(await ask("setVetoes", dev, { circleId, vetoedIds: [alok, leela] })).toEqual({
      vetoedIds: [alok, leela],
    });
    expect(await ask("setVetoes", dev, { circleId })).toEqual({ vetoedIds: [alok, leela] });
    expect(await ask("setVetoes", alok, { circleId, vetoedIds: null })).toEqual({ vetoedIds: [] });
  });

  it("clears with an empty list", async () => {
    const { circleId } = await gather(five);
    await ask("setVetoes", dev, { circleId, vetoedIds: [alok] });
    await ask("setVetoes", dev, { circleId, vetoedIds: [] });
    expect(await ask("setVetoes", dev, { circleId })).toEqual({ vetoedIds: [] });
  });

  it("ignores gaps and repeats", async () => {
    const { circleId } = await gather(five);
    const vetoedIds = [alok, null, alok, leela, null];
    expect(await ask("setVetoes", dev, { circleId, vetoedIds })).toEqual({
      vetoedIds: [alok, leela],
    });
  });

  it("is only for people who are playing", async () => {
    const { circleId } = await gather(five);
    await ask("leaveCircle", ira, { circleId });
    await expect(ask("setVetoes", ira, { circleId, vetoedIds: [dev] })).rejects.toThrow(
      "not_taking_part",
    );
    expect(await rowIn("Veto", { circleId, userId: ira })).toBeUndefined();
  });

  it("stores only ciphertext of one constant size", async () => {
    const { circleId } = await gather(five);
    const sizes = [];
    for (const vetoedIds of [[], [alok], [alok, leela]]) {
      await ask("setVetoes", dev, { circleId, vetoedIds });
      const row = (await rowIn("Veto", { circleId, userId: dev })) as { sealed: Uint8Array };
      expect(Object.keys(row).sort()).toEqual(["circleId", "expiresAt", "sealed", "userId"]);
      expect(Buffer.from(row.sealed).toString("latin1")).not.toContain(alok);
      sizes.push(row.sealed.length);
    }
    expect(new Set(sizes).size).toBe(1);
  });

  it("changes nothing the organizer can see", async () => {
    const { circleId } = await gather(five);
    const before = [await ask("lobby", ira, { circleId }), await circleOf(circleId)];
    await ask("setVetoes", dev, { circleId, vetoedIds: [alok] });
    expect([await ask("lobby", ira, { circleId }), await circleOf(circleId)]).toEqual(before);
  });

  it("forgets people who have left", async () => {
    const { circleId } = await gather(five);
    await ask("setVetoes", dev, { circleId, vetoedIds: [alok, leela] });
    await ask("leaveCircle", alok, { circleId });
    expect(await ask("setVetoes", dev, { circleId })).toEqual({ vetoedIds: [leela] });
  });

  it.each([
    ["three people", [ira, nikhil, alok]],
    ["themselves", [dev]],
    ["a stranger", [omkar]],
  ])("refuses a veto on %s", async (_, vetoedIds) => {
    const { circleId } = await gather(five);
    await expect(ask("setVetoes", dev, { circleId, vetoedIds })).rejects.toThrow("invalid_vetoes");
  });

  it("stays as it was once the draw has run", async () => {
    const { circleId } = await gather(everyone);
    await ask("setVetoes", dev, { circleId, vetoedIds: [alok, leela] });
    await ask("startDraw", ira, { circleId });
    for (const vetoedIds of [[], [alok], [alok, omkar]]) {
      await expect(ask("setVetoes", dev, { circleId, vetoedIds })).rejects.toThrow("circle_closed");
    }
    expect(await ask("setVetoes", dev, { circleId })).toEqual({ vetoedIds: [alok, leela] });
  });

  it("is closed once the pairings are out", async () => {
    const { circleId } = await drawn(five);
    await amend("Circle", { id: circleId }, { status: "revealed" });
    await expect(ask("setVetoes", dev, { circleId, vetoedIds: [] })).rejects.toThrow(
      "circle_closed",
    );
  });
});

describe("lobby", () => {
  it("lists people by name and city, in the order they joined", async () => {
    const { circleId } = await gather([ira, nikhil, dev]);
    for (const [at, userId] of [ira, nikhil, dev].sort().reverse().entries()) {
      await amend("Member", { circleId, userId }, { joinedAt: `2026-12-0${at + 1}T00:00:00Z` });
    }
    const { members, counts, circle } = await ask("lobby", dev, { circleId });
    expect(members.map(({ id }) => id)).toEqual([ira, nikhil, dev].sort().reverse());
    expect(members.find(({ id }) => id === nikhil)).toEqual({
      id: nikhil,
      name: "Nikhil",
      city: "Pune",
    });
    expect(counts).toEqual({ members: 3, fewest: 3, most: 40 });
    expect(circle).toMatchObject({ shipBy: inDays(0), organizerId: ira });
    expect(JSON.stringify(circle)).not.toContain("inviteTokenHash");
  });

  it("shows a member only the rules that name them", async () => {
    const { circleId } = await gather(five);
    await ask("setRules", ira, {
      circleId,
      rules: [
        { a: dev, b: alok },
        { a: nikhil, b: leela },
      ],
    });
    expect((await ask("lobby", ira, { circleId })).rules).toHaveLength(2);
    expect((await ask("lobby", dev, { circleId })).rules).toHaveLength(1);
    expect((await ask("lobby", alok, { circleId })).rules).toHaveLength(1);
    expect((await ask("lobby", ira, { circleId })).members).toHaveLength(5);
    expect((await ask("lobby", leela, { circleId })).rules).toEqual([
      expect.objectContaining({ a: [nikhil, leela].sort()[0] }),
    ]);
  });

  it("tells only the organizer and the leaver who is leaving", async () => {
    const { circleId } = await drawn(five);
    await ask("leaveCircle", dev, { circleId });
    const leavingSeenBy = async (viewer: string) =>
      (await ask("lobby", viewer, { circleId })).members.find(({ id }) => id === dev)?.leaving;
    expect(await leavingSeenBy(ira)).toBe(true);
    expect(await leavingSeenBy(dev)).toBe(true);
    expect(await leavingSeenBy(alok)).toBeUndefined();
  });

  it("hides the circle from strangers", async () => {
    const { circleId } = await gather(five);
    await expect(ask("lobby", omkar, { circleId })).rejects.toThrow("circle_not_found");
    await expect(ask("lobby", ira, { circleId: randomUUID() })).rejects.toThrow("circle_not_found");
    await expect(ask("lobby", ira, { circleId: "../x" })).rejects.toThrow("circle_not_found");
    await expect(ask("lobby", undefined, { circleId })).rejects.toThrow("not_signed_in");
  });
});
