import { describe, expect, it, vi } from "vitest";
import { newSalt, notice } from "../../amplify/functions/_common";
import {
  alok,
  amend,
  ask,
  CAST,
  cloud,
  dev,
  everyone,
  gather,
  ira,
  leela,
  logged,
  noticesFor,
  printed,
  recipientsIn,
  rowsIn,
  startCloud,
  write,
} from "../support/circle";
import { runExecution } from "../support/machine";

startCloud();

async function wholeStory() {
  const { circleId, token } = await gather(everyone);
  await ask("setVetoes", dev, { circleId, vetoedIds: [alok] });
  vi.stubEnv("DRAW_SM_ARN", "arn:aws:states:ap-south-1:000000000000:stateMachine:DrawCircle");
  vi.stubEnv("HEAL_SM_ARN", "arn:aws:states:ap-south-1:000000000000:stateMachine:HealCircle");
  cloud.workflows.executions = [];
  await ask("startDraw", ira, { circleId });
  const draw = await runExecution({ repeats: 2 });
  const drawn = await recipientsIn(circleId, everyone);
  for (const member of everyone) {
    await write("Wishlist", { circleId, owner: member, items: [{ title: "Cinnamon tea" }] });
    await ask("santaView", member, { circleId });
  }
  await ask("leaveCircle", leela, { circleId });
  await ask("previewHeal", ira, { circleId, leavingId: leela });
  await ask("confirmHeal", ira, { circleId, leavingId: leela });
  const heal = await runExecution({ repeats: 2 });
  await amend("Circle", { id: circleId }, { revealDate: "2020-01-01" });
  await ask("revealPairings", dev, { circleId });
  vi.unstubAllEnvs();
  return { circleId, token, drawn, histories: [draw.history, heal.history] };
}

const callsTo = (operation: string) => cloud.calls.filter((call) => call.operation === operation);

describe("what the system lets slip", () => {
  it("logs people only as callers, and no names, wishes or tokens", async () => {
    const { token } = await wholeStory();
    expect(logged().length).toBeGreaterThan(30);
    for (const line of logged()) {
      const { caller, ...rest } = line;
      expect(caller === undefined || everyone.includes(caller as string)).toBe(true);
      for (const { id, name } of CAST) {
        expect(JSON.stringify(rest)).not.toContain(id);
        expect(JSON.stringify(line)).not.toContain(name);
      }
      expect(JSON.stringify(line)).not.toContain("Cinnamon");
      expect(JSON.stringify(line)).not.toContain(token);
    }
  });

  it("keeps every member id out of execution history", async () => {
    const { histories } = await wholeStory();
    for (const history of histories) {
      for (const { id, name } of CAST) {
        expect(history).not.toContain(id);
        expect(history).not.toContain(name);
      }
    }
  });

  it("seals with a context that names only the circle, the owner and the purpose", async () => {
    const { circleId } = await wholeStory();
    const contexts = [...callsTo("Encrypt"), ...callsTo("Decrypt")].map(
      ({ input }) => input.EncryptionContext as Record<string, string>,
    );
    for (const context of contexts) {
      const owner = context.purpose === "pairing" ? "giverId" : "userId";
      expect(Object.keys(context).sort()).toEqual(["circleId", owner, "purpose"].sort());
      expect(context.circleId).toBe(circleId);
      expect(everyone).toContain(context[owner]);
    }
    expect(new Set(contexts.map(({ purpose }) => purpose))).toEqual(new Set(["pairing", "veto"]));
  });

  it("uses each key for its own purpose only", async () => {
    await wholeStory();
    for (const { input } of [...callsTo("Encrypt"), ...callsTo("Decrypt")]) {
      const { purpose } = input.EncryptionContext as Record<string, string>;
      expect(input.KeyId).toBe(
        process.env[purpose === "pairing" ? "PAIRING_KEY_ID" : "VETO_KEY_ID"],
      );
    }
  });

  it("seals in an order that says nothing about the ring", async () => {
    const { circleId } = await gather(everyone);
    cloud.calls = [];
    await ask("startDraw", ira, { circleId });
    const order = callsTo("Encrypt").map(
      ({ input }) => (input.EncryptionContext as Record<string, string>).giverId,
    );
    expect([...order].sort()).toEqual([...everyone].sort());
    const written = callsTo("TransactWriteItems").flatMap(({ input }) =>
      (input.TransactItems as { Put?: { Item: { giverId?: { S: string } } } }[]).flatMap(
        ({ Put }) => Put?.Item.giverId?.S ?? [],
      ),
    );
    expect(written).toEqual([...everyone].sort());
  });

  it("never asks the database for the recipient by name", async () => {
    const { circleId } = await gather(everyone);
    await ask("startDraw", ira, { circleId });
    const { recipient } = await ask("openEnvelope", dev, { circleId });
    cloud.calls = [];
    await ask("santaView", dev, { circleId });
    await ask("openEnvelope", dev, { circleId });
    expect(cloud.calls.length).toBeGreaterThan(4);
    expect(JSON.stringify(cloud.calls)).not.toContain(recipient.id);
  });

  it("sends the same notice to the affected giver and the decoys", async () => {
    const { circleId } = await wholeStory();
    const resealed = (await noticesFor(circleId)).filter(
      ({ kind }) => kind === "recipient_changed",
    );
    expect(resealed).toHaveLength(3);
    expect(new Set(resealed.map(({ body }) => body)).size).toBe(1);
    for (const { body } of await noticesFor(circleId)) {
      for (const { id, name } of CAST) {
        expect(body).not.toContain(id);
        expect(body).not.toContain(name);
      }
    }
  });

  it("writes notices the app can read back", async () => {
    const { circleId } = await wholeStory();
    for (const notice of await rowsIn("Notice", circleId)) {
      expect(notice).toEqual({
        __typename: "Notice",
        id: expect.any(String),
        owner: notice.userId,
        userId: expect.any(String),
        circleId,
        kind: expect.any(String),
        body: expect.any(String),
        read: false,
        expiresAt: expect.any(Number),
        createdAt: expect.stringMatching(/Z$/),
        updatedAt: expect.stringMatching(/Z$/),
      });
    }
  });

  it("gives notices ids that nobody can work out", async () => {
    const { circleId } = await wholeStory();
    const { noticeSeed } = (await rowsIn("Circle", circleId))[0];
    expect(noticeSeed).toMatch(/^[0-9a-f]{64}$/);
    const ids = (await rowsIn("Notice", circleId)).map(({ id }) => id as string);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{64}$/);
    const facts = ["envelope_ready", 1, dev] as const;
    const idWith = (seed: string) =>
      notice({ id: circleId, expiresAt: 1, noticeSeed: seed }, facts[2], facts[0], facts[1]).Put
        ?.Item?.id;
    expect(ids).toContain(idWith(noticeSeed as string));
    expect(ids).not.toContain(idWith(newSalt()));
  });

  it("gives every stored row an expiry", async () => {
    const { circleId } = await wholeStory();
    for (const table of [
      "Circle",
      "Member",
      "PublicRule",
      "Veto",
      "Sealed",
      "Receipt",
      "Notice",
    ] as const) {
      for (const row of await rowsIn(table, circleId))
        expect(row.expiresAt).toEqual(expect.any(Number));
    }
  });

  it("never acts on a stale read", async () => {
    await wholeStory();
    const reads = [...callsTo("GetItem"), ...callsTo("Query")];
    expect(reads.length).toBeGreaterThan(50);
    for (const { input } of reads) expect(input.ConsistentRead).toBe(true);
  });

  it("prints nothing except through the logger", async () => {
    await wholeStory();
    for (const [line, ...extra] of printed.mock.calls) {
      expect(JSON.parse(String(line))).toMatchObject({ level: "info" });
      expect(extra).toEqual([]);
    }
  });
});
