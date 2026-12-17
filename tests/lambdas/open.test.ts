import { describe, expect, it } from "vitest";
import {
  alok,
  amend,
  ask,
  dev,
  drawn,
  erase,
  gather,
  inDays,
  ira,
  leela,
  nameOf,
  nikhil,
  omkar,
  PLANS,
  rowIn,
  startCloud,
  write,
} from "../support/circle";

startCloud();

const five = [ira, nikhil, dev, alok, leela];

describe("openEnvelope", () => {
  it("names the caller's own recipient", async () => {
    const { circleId } = await drawn(five);
    const { recipient } = await ask("openEnvelope", dev, { circleId });
    expect(recipient).toEqual({ id: recipient.id, name: nameOf(recipient.id), city: "Pune" });
    expect(five).toContain(recipient.id);
  });

  it("ignores any other identity in the arguments", async () => {
    const { circleId } = await drawn(five);
    const honest = await ask("openEnvelope", dev, { circleId });
    const asked = await ask("openEnvelope", dev, {
      circleId,
      userId: alok,
      giverId: alok,
      caller: alok,
    });
    expect(asked).toEqual(honest);
  });

  it("cannot open a row copied from someone else", async () => {
    const { circleId } = await drawn(five);
    const theirs = await rowIn("Sealed", { circleId, giverId: alok });
    await write("Sealed", { ...theirs, giverId: dev });
    await expect(ask("openEnvelope", dev, { circleId })).rejects.toThrow("something_went_wrong");
  });

  it("stays shut before the draw and to strangers", async () => {
    const open = await gather(five);
    await expect(ask("openEnvelope", dev, { circleId: open.circleId })).rejects.toThrow(
      "not_drawn_yet",
    );
    const { circleId } = await drawn(five);
    await expect(ask("openEnvelope", omkar, { circleId })).rejects.toThrow("circle_not_found");
    await expect(ask("openEnvelope", undefined, { circleId })).rejects.toThrow("not_signed_in");
  });
});

describe("santaView", () => {
  it("stays shut while the draw is still being sealed", async () => {
    const { circleId } = await drawn(five);
    await amend("Circle", { id: circleId }, { status: "drawing" });
    await expect(ask("santaView", dev, { circleId })).rejects.toThrow("not_drawn_yet");
    await expect(ask("openEnvelope", dev, { circleId })).rejects.toThrow("not_drawn_yet");
  });

  it("adds the wishlist, budget and dates", async () => {
    const { circleId } = await drawn(five);
    const { recipient } = await ask("openEnvelope", dev, { circleId });
    await write("Wishlist", {
      circleId,
      owner: recipient.id,
      items: [
        { title: "Filter coffee", link: "https://example.com/coffee", note: "dark roast" },
        { title: "Socks" },
      ],
      neverBuy: ["Candles"],
    });
    expect(await ask("santaView", dev, { circleId })).toEqual({
      recipient,
      wishlist: {
        items: [
          { title: "Filter coffee", link: "https://example.com/coffee", note: "dark roast" },
          { title: "Socks" },
        ],
        neverBuy: ["Candles"],
      },
      budget: { min: 500, max: 1500, currency: "INR" },
      revealDate: PLANS.revealDate,
      shipBy: inDays(0),
      bought: false,
      version: 1,
    });
  });

  it("copes with a missing wishlist", async () => {
    const { circleId } = await drawn(five);
    expect((await ask("santaView", dev, { circleId })).wishlist).toEqual({
      items: [],
      neverBuy: [],
    });
  });

  it.each([
    ["a json string", JSON.stringify([{ title: "Tea" }]), [{ title: "Tea" }]],
    ["a broken string", "[{", []],
    ["an object", { title: "Tea" }, []],
    [
      "odd entries",
      [null, 4, { title: "" }, { title: 5 }, { title: "Tea", note: 7 }],
      [{ title: "Tea" }],
    ],
    ["a script link", [{ title: "Tea", link: "javascript:alert(1)" }], [{ title: "Tea" }]],
    [
      "a link hidden in a script",
      [{ title: "Tea", link: "javascript:x//https://a.b" }],
      [{ title: "Tea" }],
    ],
    [
      "a plain link",
      [{ title: "Tea", link: "HTTP://a.b" }],
      [{ title: "Tea", link: "HTTP://a.b" }],
    ],
    [
      "an endless link",
      [{ title: "Tea", link: `https://a.b/${"x".repeat(2048)}` }],
      [{ title: "Tea" }],
    ],
    ["blank text", [{ title: "  " }, { title: "Tea", note: " " }], [{ title: "Tea" }]],
    [
      "huge text",
      [{ title: "x".repeat(9000), note: "y".repeat(9000) }],
      [{ title: "x".repeat(500), note: "y".repeat(500) }],
    ],
    [
      "a huge list",
      Array.from({ length: 60 }, () => ({ title: "Tea" })),
      Array.from({ length: 50 }, () => ({ title: "Tea" })),
    ],
    ["a huge number", [{ title: "Tea", price: 12345678901234567890n }], [{ title: "Tea" }]],
  ])("cleans %s", async (_, items, expected) => {
    const { circleId } = await drawn(five);
    const { recipient } = await ask("openEnvelope", dev, { circleId });
    await write("Wishlist", { circleId, owner: recipient.id, items, neverBuy: "Candles" });
    expect((await ask("santaView", dev, { circleId })).wishlist).toEqual({
      items: expected,
      neverBuy: [],
    });
  });

  it("cleans the never-buy list", async () => {
    const { circleId } = await drawn(five);
    const { recipient } = await ask("openEnvelope", dev, { circleId });
    const neverBuy = [null, " ", "x".repeat(9000), ...Array.from({ length: 60 }, () => "Candles")];
    await write("Wishlist", { circleId, owner: recipient.id, neverBuy });
    const { wishlist } = await ask("santaView", dev, { circleId });
    expect(wishlist.neverBuy).toEqual([
      "x".repeat(500),
      ...Array.from({ length: 49 }, () => "Candles"),
    ]);
  });

  it("shows the recipient's wishlist, not somebody else's", async () => {
    const { circleId } = await drawn(five);
    for (const owner of five)
      await write("Wishlist", { circleId, owner, items: [{ title: nameOf(owner) }] });
    for (const member of five) {
      const { recipient, wishlist } = await ask("santaView", member, { circleId });
      expect(wishlist.items).toEqual([{ title: recipient.name }]);
    }
  });

  it("remembers who has bought their gift", async () => {
    const { circleId } = await drawn(five);
    await ask("setBought", dev, { circleId, bought: true });
    for (const member of five) {
      expect((await ask("santaView", member, { circleId })).bought).toBe(member === dev);
    }
  });

  it("waits when the recipient has just been taken out", async () => {
    const { circleId } = await drawn(five);
    const { recipient } = await ask("openEnvelope", dev, { circleId });
    await erase("Member", { circleId, userId: recipient.id });
    await expect(ask("santaView", dev, { circleId })).rejects.toThrow("repair_in_progress");
  });

  it("stays shut before the draw and to strangers", async () => {
    const open = await gather(five);
    await expect(ask("santaView", dev, { circleId: open.circleId })).rejects.toThrow(
      "not_drawn_yet",
    );
    const { circleId } = await drawn(five);
    await expect(ask("santaView", omkar, { circleId })).rejects.toThrow("circle_not_found");
  });
});
