import { describe, expect, it } from "vitest";
import { MOST_PROOF_BYTES } from "../../shared/api";
import {
  alok,
  amend,
  ask,
  cloud,
  dev,
  drawn,
  everyone,
  ira,
  kavya,
  leela,
  nikhil,
  noticesFor,
  omkar,
  recipientsIn,
  rowIn,
  rowsIn,
  startCloud,
} from "../support/circle";

startCloud();

const five = [ira, nikhil, dev, alok, leela];
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]);
const jpeg = JPEG.toString("base64");

async function bought(members = five) {
  const circle = await drawn(members);
  const recipients = await recipientsIn(circle.circleId, members);
  for (const member of members) {
    await ask("setBought", member, { circleId: circle.circleId, bought: true });
  }
  return { ...circle, recipients };
}

async function posted(members = five) {
  const circle = await bought(members);
  await ask("setShipped", alok, {
    circleId: circle.circleId,
    shipped: true,
    courier: "india-post",
    trackingId: " EE123456789IN ",
  });
  return circle;
}

const reveal = (circleId: string) => amend("Circle", { id: circleId }, { revealDate: "2020-01-01" });
const santaOf = (recipients: Map<string, string>, person: string) =>
  [...recipients].find(([, recipient]) => recipient === person)?.[0] as string;

describe("posting a gift", () => {
  it("keeps the courier and tracking for the santa alone", async () => {
    const { circleId } = await posted();
    const { shipments } = await ask("shipments", alok, { circleId });
    expect(shipments).toEqual([
      {
        giverId: alok,
        recipientId: null,
        shippedAt: expect.any(String),
        courier: "india-post",
        trackingId: "EE123456789IN",
        proofAt: null,
      },
    ]);
    expect((await ask("shipments", ira, { circleId })).shipments).toEqual([]);
  });

  it("stores the tracking id sealed, never as text", async () => {
    const { circleId } = await posted();
    const row = await rowIn("Member", { circleId, userId: alok });
    expect(row).toMatchObject({ courier: "india-post", shippedAt: expect.any(String) });
    expect(JSON.stringify(row)).not.toContain("EE123456789IN");
  });

  it("shows the organizer who posted, and nothing about where", async () => {
    const { circleId } = await posted();
    const organizer = await ask("lobby", ira, { circleId });
    const row = organizer.members.find(({ id }) => id === alok);
    expect(row).toEqual({
      id: alok,
      name: "Alok",
      city: "Pune",
      leaving: false,
      shipped: true,
      proof: false,
      received: false,
    });
    expect(organizer.members.find(({ id }) => id === dev)).toMatchObject({ shipped: false });
    const other = await ask("lobby", dev, { circleId });
    expect(other.members.find(({ id }) => id === alok)).toEqual({ id: alok, name: "Alok", city: "Pune" });
    expect((await ask("lobby", alok, { circleId })).me).toMatchObject({ shipped: true, received: false });
  });

  it("keeps the first posting time when the details change", async () => {
    const { circleId } = await posted();
    const [first] = (await ask("shipments", alok, { circleId })).shipments;
    await ask("setShipped", alok, { circleId, shipped: true, courier: "hand" });
    const [second] = (await ask("shipments", alok, { circleId })).shipments;
    expect(second).toMatchObject({ shippedAt: first.shippedAt, courier: "hand", trackingId: null });
  });

  it("asks for a purchase, a known courier and a clean tracking id", async () => {
    const { circleId } = await drawn(five);
    const ship = (args: object) => ask("setShipped", alok, { circleId, shipped: true, ...args });
    await expect(ship({ courier: "dtdc" })).rejects.toThrow("not_bought");
    await ask("setBought", alok, { circleId, bought: true });
    await expect(ship({ courier: "pigeon" })).rejects.toThrow("invalid_courier");
    await expect(ship({ courier: "dtdc", trackingId: "x".repeat(41) })).rejects.toThrow("invalid_tracking");
    await expect(ship({ courier: "dtdc", trackingId: "<script>" })).rejects.toThrow("invalid_tracking");
    await expect(ship({ courier: "hand", trackingId: "AB12" })).rejects.toThrow("invalid_tracking");
    await expect(ship({ courier: "dtdc", trackingId: 42 })).rejects.toThrow("invalid_tracking");
    await expect(ship({ courier: "dtdc", trackingId: "  " })).resolves.toEqual({ shipped: true });
  });

  it("can be ticked before the details are known", async () => {
    const { circleId } = await bought();
    await ask("setShipped", alok, { circleId, shipped: true, courier: "dtdc", trackingId: "D1" });
    await ask("setShipped", alok, { circleId, shipped: true });
    const [mine] = (await ask("shipments", alok, { circleId })).shipments;
    expect(mine).toMatchObject({ courier: null, trackingId: null });
    expect(await rowIn("Member", { circleId, userId: alok })).not.toHaveProperty("courier");
  });

  it("is only open between the draw and reveal night", async () => {
    const early = await drawn(five, {});
    await amend("Circle", { id: early.circleId }, { status: "open" });
    await expect(
      ask("setShipped", alok, { circleId: early.circleId, shipped: true, courier: "dtdc" }),
    ).rejects.toThrow("not_drawn_yet");
    const { circleId } = await bought();
    await amend("Circle", { id: circleId }, { status: "revealed" });
    await expect(ask("setShipped", alok, { circleId, shipped: true, courier: "dtdc" })).rejects.toThrow(
      "circle_closed",
    );
  });

  it("refuses a santa whose envelope was resealed since they looked", async () => {
    const { circleId } = await bought();
    await amend("Member", { circleId, userId: alok }, { resealed: 3 });
    await expect(
      ask("setShipped", alok, { circleId, shipped: true, courier: "dtdc", version: 2 }),
    ).rejects.toThrow("envelope_changed");
    await expect(
      ask("setShipped", alok, { circleId, shipped: true, courier: "dtdc", version: 3 }),
    ).resolves.toEqual({ shipped: true });
  });

  it("forgets the posting when it is unticked or the gift is unbought", async () => {
    const { circleId } = await posted();
    await ask("saveProof", alok, { circleId, image: jpeg, type: "image/jpeg" });
    await ask("setShipped", alok, { circleId, shipped: false });
    expect((await ask("shipments", alok, { circleId })).shipments).toEqual([]);
    expect(await rowIn("Proof", { circleId, giverId: alok })).toBeUndefined();
    const row = await rowIn("Member", { circleId, userId: alok });
    expect(row).not.toHaveProperty("tracking");
    expect(row).not.toHaveProperty("courier");
    await ask("setShipped", alok, { circleId, shipped: false });

    await ask("setShipped", alok, { circleId, shipped: true, courier: "dtdc", trackingId: "D1" });
    await ask("setBought", alok, { circleId, bought: false });
    expect((await ask("lobby", alok, { circleId })).me).toMatchObject({ bought: false, shipped: false });
    expect((await ask("shipments", alok, { circleId })).shipments).toEqual([]);
  });

  it("refuses someone who has left", async () => {
    const { circleId } = await bought();
    await amend("Member", { circleId, userId: alok }, { leftAt: "2026-12-01T00:00:00.000Z" });
    await expect(ask("setShipped", alok, { circleId, shipped: true })).rejects.toThrow("not_taking_part");
    await expect(ask("setReceived", alok, { circleId, received: true })).rejects.toThrow("not_taking_part");
  });

  it("refuses people outside the circle", async () => {
    const { circleId } = await posted();
    await expect(ask("setShipped", kavya, { circleId, shipped: true, courier: "dtdc" })).rejects.toThrow(
      "circle_not_found",
    );
    await expect(ask("shipments", kavya, { circleId })).rejects.toThrow("circle_not_found");
    await expect(ask("setReceived", kavya, { circleId, received: true })).rejects.toThrow(
      "circle_not_found",
    );
  });
});

describe("proof of posting", () => {
  it("seals the receipt photo and shows it back to the santa", async () => {
    const { circleId } = await posted();
    expect(await ask("saveProof", alok, { circleId, image: jpeg, type: "image/jpeg" })).toEqual({
      proof: true,
    });
    expect(await ask("shipmentProof", alok, { circleId, giverId: alok })).toEqual({
      giverId: alok,
      type: "image/jpeg",
      image: jpeg,
    });
    const stored = await rowIn("Proof", { circleId, giverId: alok });
    expect(Buffer.from(stored?.body as Uint8Array).includes(JPEG)).toBe(false);
    const [mine] = (await ask("shipments", alok, { circleId })).shipments;
    expect(mine.proofAt).toEqual(expect.any(String));
    const organizer = await ask("lobby", ira, { circleId });
    expect(organizer.members.find(({ id }) => id === alok)).toMatchObject({ proof: true });
  });

  it("keeps the photo while the details change, and drops it on request", async () => {
    const { circleId } = await posted();
    await ask("saveProof", alok, { circleId, image: PNG.toString("base64"), type: "image/png" });
    await ask("setShipped", alok, { circleId, shipped: true, courier: "dtdc", trackingId: "D9" });
    expect(await ask("shipmentProof", alok, { circleId, giverId: alok })).toMatchObject({ type: "image/png" });
    expect(await ask("saveProof", alok, { circleId, image: null })).toEqual({ proof: false });
    expect(await rowIn("Proof", { circleId, giverId: alok })).toBeUndefined();
    await expect(ask("shipmentProof", alok, { circleId, giverId: alok })).rejects.toThrow("not_shipped");
  });

  it("takes only a small jpeg, png or webp", async () => {
    const { circleId } = await posted();
    const save = (image: unknown, type: unknown) => ask("saveProof", alok, { circleId, image, type });
    await expect(save(WEBP.toString("base64"), "image/webp")).resolves.toEqual({ proof: true });
    await expect(save(jpeg, "image/gif")).rejects.toThrow("invalid_proof");
    await expect(save(jpeg, "image/png")).rejects.toThrow("invalid_proof");
    await expect(save("not base64!", "image/jpeg")).rejects.toThrow("invalid_proof");
    await expect(save("", "image/jpeg")).rejects.toThrow("invalid_proof");
    await expect(save(42, "image/jpeg")).rejects.toThrow("invalid_proof");
    const huge = Buffer.concat([JPEG, Buffer.alloc(MOST_PROOF_BYTES)]).toString("base64");
    await expect(save(huge, "image/jpeg")).rejects.toThrow("invalid_proof");
  });

  it("needs the gift posted first", async () => {
    const { circleId } = await bought();
    await expect(ask("saveProof", alok, { circleId, image: jpeg, type: "image/jpeg" })).rejects.toThrow(
      "not_shipped",
    );
    await expect(ask("shipmentProof", alok, { circleId, giverId: alok })).rejects.toThrow("not_shipped");
  });

  it("stays with the santa until reveal night", async () => {
    const { circleId, recipients } = await posted();
    await ask("saveProof", alok, { circleId, image: jpeg, type: "image/jpeg" });
    for (const member of [ira, recipients.get(alok) as string]) {
      await expect(ask("shipmentProof", member, { circleId, giverId: alok })).rejects.toThrow("too_early");
    }
  });

  it("will not open a photo sealed for an older envelope", async () => {
    const { circleId } = await posted();
    await ask("saveProof", alok, { circleId, image: jpeg, type: "image/jpeg" });
    await amend("Proof", { circleId, giverId: alok }, { version: 7 });
    await expect(ask("shipmentProof", alok, { circleId, giverId: alok })).rejects.toThrow("not_shipped");
  });
});

describe("arrival", () => {
  it("lets anyone tick that their gift came, and tells only the organizer", async () => {
    const { circleId } = await bought();
    expect(await ask("setReceived", dev, { circleId, received: true })).toEqual({ received: true });
    expect((await ask("lobby", dev, { circleId })).me).toMatchObject({ received: true });
    const organizer = await ask("lobby", ira, { circleId });
    expect(organizer.members.find(({ id }) => id === dev)).toMatchObject({ received: true });
    expect(organizer.members.find(({ id }) => id === alok)).toMatchObject({ received: false });
    expect((await ask("lobby", nikhil, { circleId })).members.find(({ id }) => id === dev)).not.toHaveProperty(
      "received",
    );
    await ask("setReceived", dev, { circleId, received: false });
    expect((await ask("lobby", dev, { circleId })).me).toMatchObject({ received: false });
  });

  it("can be ticked after reveal night but not before the draw", async () => {
    const { circleId } = await bought();
    await reveal(circleId);
    await ask("revealPairings", dev, { circleId });
    await expect(ask("setReceived", dev, { circleId, received: true })).resolves.toEqual({ received: true });
    await amend("Circle", { id: circleId }, { status: "open" });
    await expect(ask("setReceived", dev, { circleId, received: true })).rejects.toThrow("not_drawn_yet");
  });
});

describe("on reveal night", () => {
  it("opens the details to the organizer and to the person the gift was for", async () => {
    const { circleId, recipients } = await posted();
    await ask("saveProof", alok, { circleId, image: jpeg, type: "image/jpeg" });
    await reveal(circleId);
    const toWhom = recipients.get(alok) as string;
    const expected = {
      giverId: alok,
      recipientId: toWhom,
      courier: "india-post",
      trackingId: "EE123456789IN",
      proofAt: expect.any(String),
    };
    expect((await ask("shipments", ira, { circleId })).shipments).toEqual([expect.objectContaining(expected)]);
    expect((await ask("shipments", toWhom, { circleId })).shipments).toEqual([
      expect.objectContaining(expected),
    ]);
    expect(await ask("shipmentProof", toWhom, { circleId, giverId: alok })).toMatchObject({ image: jpeg });
    expect(await ask("shipmentProof", ira, { circleId, giverId: alok })).toMatchObject({ image: jpeg });

    const bystander = five.find((member) => ![ira, alok, toWhom].includes(member)) as string;
    expect((await ask("shipments", bystander, { circleId })).shipments).toEqual([]);
    await expect(ask("shipmentProof", bystander, { circleId, giverId: alok })).rejects.toThrow("organizer_only");
  });

  it("fails safe when the key service fails", async () => {
    const { circleId } = await posted();
    await reveal(circleId);
    cloud.failNext("Decrypt", "KMSInternalException");
    await expect(ask("shipments", ira, { circleId })).rejects.toThrow("something_went_wrong");
  });

  it("skips a sealed row that no longer opens", async () => {
    const { circleId } = await posted();
    await reveal(circleId);
    await amend("Sealed", { circleId, giverId: alok }, { sealed: new Uint8Array([1, 2, 3]) });
    const [row] = (await ask("shipments", ira, { circleId })).shipments;
    expect(row).toMatchObject({ giverId: alok, recipientId: null });
  });
});

describe("repairs", () => {
  it("clears the posting of every santa who gets a new person", async () => {
    const circle = await bought();
    const { circleId } = circle;
    for (const member of five) {
      await ask("setShipped", member, { circleId, shipped: true, courier: "dtdc", trackingId: "D1" });
    }
    await ask("saveProof", dev, { circleId, image: jpeg, type: "image/jpeg" });
    await ask("leaveCircle", leela, { circleId });
    await ask("confirmHeal", ira, { circleId, leavingId: leela, mode: "full" });
    const lobby = await ask("lobby", ira, { circleId });
    expect(lobby.members.map(({ shipped, proof }) => ({ shipped, proof }))).toEqual(
      Array(4).fill({ shipped: false, proof: false }),
    );
    const rows = await rowsIn("Member", circleId);
    for (const row of rows) expect(row).not.toHaveProperty("tracking");
  });

  it("leaves a santa's posting alone when their person stays", async () => {
    const { circleId, recipients } = await bought(everyone);
    const keeper = everyone.find(
      (member) => member !== omkar && recipients.get(member) !== omkar && santaOf(recipients, member) !== omkar,
    ) as string;
    await ask("setShipped", keeper, { circleId, shipped: true, courier: "dtdc" });
    await ask("leaveCircle", omkar, { circleId });
    await ask("confirmHeal", ira, { circleId, leavingId: omkar });
    expect((await ask("lobby", keeper, { circleId })).me).toMatchObject({ shipped: true });
  });
});

describe("reminders", () => {
  it("nudges everyone who has not posted yet", async () => {
    const { circleId } = await posted();
    expect(await ask("remindShippers", ira, { circleId })).toEqual({ reminded: 4 });
    const kinds = await noticesFor(circleId);
    const nudged = kinds.filter(({ kind }) => kind === "ship_reminder").map(({ owner }) => owner);
    expect(nudged.sort()).toEqual(five.filter((member) => member !== alok).sort());
    expect(await ask("remindShippers", ira, { circleId })).toEqual({ reminded: 4 });
    expect((await noticesFor(circleId)).filter(({ kind }) => kind === "ship_reminder")).toHaveLength(4);
  });

  it("has nobody to nudge once everyone has posted", async () => {
    const { circleId } = await bought();
    for (const member of five) await ask("setShipped", member, { circleId, shipped: true });
    expect(await ask("remindShippers", ira, { circleId })).toEqual({ reminded: 0 });
    expect(await noticesFor(circleId)).not.toContainEqual(expect.objectContaining({ kind: "ship_reminder" }));
  });

  it("is for the organizer, after the draw, before reveal night", async () => {
    const { circleId } = await posted();
    await expect(ask("remindShippers", alok, { circleId })).rejects.toThrow("organizer_only");
    await reveal(circleId);
    await expect(ask("remindShippers", ira, { circleId })).rejects.toThrow("circle_closed");
    await amend("Circle", { id: circleId }, { status: "revealed" });
    await expect(ask("remindShippers", ira, { circleId })).rejects.toThrow("circle_closed");
    await amend("Circle", { id: circleId }, { status: "open" });
    await expect(ask("remindShippers", ira, { circleId })).rejects.toThrow("not_drawn_yet");
  });
});
