import { describe, expect, it, vi } from "vitest";
import {
  log,
  refuse,
  resolver,
  setting,
  settle,
  task,
  transact,
} from "../../amplify/functions/_common";
import { inviteMatches, newInvite } from "../../amplify/functions/_common/invite";
import { newSalt, secureRng } from "../../amplify/functions/_common/kms";
import { GENERIC_TROUBLE, troubleFor } from "../../amplify/functions/_common/notices";
import { cloud, dev, ira, logged, printed, startCloud } from "../support/circle";

startCloud();

describe("log", () => {
  it("writes one json line with the allowed fields", () => {
    log({
      step: "draw.validate",
      circleId: ira,
      caller: dev,
      outcome: "ok",
      counts: { members: 4 },
    });
    expect(printed).toHaveBeenCalledTimes(1);
    expect(logged()).toEqual([
      {
        level: "info",
        step: "draw.validate",
        circleId: ira,
        caller: dev,
        outcome: "ok",
        counts: { members: 4 },
      },
    ]);
  });

  it("leaves out what it wasn't given", () => {
    log({ step: "draw.validate", counts: {} });
    expect(String(printed.mock.calls[0][0])).toBe('{"level":"info","step":"draw.validate"}');
  });

  it("drops everything else, even when types are bypassed", () => {
    const sneaky = {
      step: `sealed ${dev}`,
      circleId: "Kavya",
      caller: { recipient: dev },
      outcome: `gave to ${dev}`,
      counts: { [dev]: 1, members: "Kavya", sealed: 3 },
      recipientId: dev,
      wishlist: "Kavya wants tea",
    };
    log(sneaky as never);
    expect(logged()).toEqual([
      { level: "info", step: "withheld", outcome: "withheld", counts: { sealed: 3 } },
    ]);
  });
});

describe("resolver", () => {
  const event = { fieldName: "peek", arguments: { circleId: ira }, identity: { sub: dev } };

  it("routes by field name with the caller's own sub", async () => {
    const peek = vi.fn(async () => ({ seen: true }));
    expect(await resolver({ peek })(event)).toEqual({ seen: true });
    expect(peek).toHaveBeenCalledWith({ circleId: ira }, dev);
    expect(logged()).toEqual([
      { level: "info", step: "peek", circleId: ira, caller: dev, outcome: "ok" },
    ]);
  });

  it.each(["toString", "constructor", "__proto__", "other"])(
    "refuses the field %s",
    async (fieldName) => {
      await expect(resolver({ peek: async () => 1 })({ ...event, fieldName })).rejects.toThrow(
        "unknown_operation",
      );
    },
  );

  it("refuses a circle id that can't be one", async () => {
    const peek = vi.fn(async () => 1);
    for (const circleId of ["../x", "", 5, null, { S: ira }]) {
      const odd = { ...event, arguments: { circleId } };
      await expect(resolver({ peek })(odd)).rejects.toThrow("circle_not_found");
    }
    expect(peek).not.toHaveBeenCalled();
  });

  it("refuses callers without a sub", async () => {
    const peek = vi.fn(async () => 1);
    for (const identity of [null, undefined, {}]) {
      await expect(resolver({ peek })({ ...event, identity })).rejects.toThrow("not_signed_in");
    }
    expect(peek).not.toHaveBeenCalled();
  });

  it("hides what went wrong inside", async () => {
    const peek = async () => {
      throw Object.assign(new TypeError(`no row for ${ira}`), { recipient: ira });
    };
    const error = await resolver({ peek })(event).catch((caught: unknown) => caught);
    expect(Object.entries(error as object)).toEqual([["name", "Refusal"]]);
    expect((error as Error).message).toBe("something_went_wrong");
    expect((error as Error).cause).toBeUndefined();
    expect((error as Error).stack).not.toContain(ira);
    expect(logged()).toEqual([expect.objectContaining({ step: "peek", outcome: "TypeError" })]);
  });
});

describe("task", () => {
  it("hands on nothing but the run itself", async () => {
    const work = vi.fn(async () => "done");
    await task("draw.validate", work)({ circleId: ira, version: 3, extra: dev } as never);
    expect(work).toHaveBeenCalledWith({ circleId: ira, version: 3 });
    expect(logged()).toEqual([
      { level: "info", step: "draw.validate", circleId: ira, outcome: "ok" },
    ]);
  });

  it("tells a workflow which errors are worth another try", async () => {
    const run = { circleId: ira, version: 3 };
    const breaking = task("draw.validate", async () => {
      throw Object.assign(new Error(`throttled ${dev}`), { name: "ThrottlingException" });
    });
    const refusing = task("draw.validate", async () => refuse("stale_run"));
    const fault = (await breaking(run).catch((caught: unknown) => caught)) as Error;
    expect(Object.entries(fault)).toEqual([["name", "StepFailed"]]);
    expect(fault.message).toBe("something_went_wrong");
    expect(fault.cause).toBeUndefined();
    expect(fault.stack).not.toContain(dev);
    await expect(refusing(run)).rejects.toMatchObject({ name: "Refusal", message: "stale_run" });
    expect(logged().map(({ outcome }) => outcome)).toEqual(["ThrottlingException", "stale_run"]);
  });
});

describe("invites", () => {
  it("match only their own hash", () => {
    const { token, hash } = newInvite();
    expect(Buffer.from(token, "base64url")).toHaveLength(16);
    expect(inviteMatches(token, hash)).toBe(true);
    expect(inviteMatches(newInvite().token, hash)).toBe(false);
    expect(inviteMatches(token, undefined)).toBe(false);
    expect(inviteMatches(token, "")).toBe(false);
    expect(inviteMatches(hash, hash)).toBe(false);
    expect(inviteMatches(undefined, hash)).toBe(false);
  });
});

describe("randomness", () => {
  it("makes 32 byte salts and covers the whole range", () => {
    expect(newSalt()).toMatch(/^[0-9a-f]{64}$/);
    expect(newSalt()).not.toBe(newSalt());
    const seen = new Set(Array.from({ length: 400 }, () => secureRng(5)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("transact", () => {
  const nothing = { when: "attribute_not_exists(#id)", values: {} };
  const checkNothing = async () => {
    const { check } = await import("../../amplify/functions/_common");
    return transact([check("Circle", { id: crypto.randomUUID() }, nothing)]);
  };

  it("gives up on a conflict that never clears", async () => {
    for (let i = 0; i < 8; i++) {
      cloud.failNext("TransactWriteItems", "TransactionCanceledException", {
        CancellationReasons: [{ Code: "TransactionConflict" }],
      });
    }
    await expect(checkNothing()).rejects.toThrow();
    expect(cloud.calls.filter(({ operation }) => operation === "TransactWriteItems")).toHaveLength(
      8,
    );
  }, 20_000);

  it("doesn't repeat any other refusal", async () => {
    cloud.failNext("TransactWriteItems", "AccessDeniedException");
    await expect(checkNothing()).rejects.toThrow();
    cloud.failNext("TransactWriteItems", "TransactionCanceledException", {
      CancellationReasons: [{ Code: "TransactionConflict" }, { Code: "ConditionalCheckFailed" }],
    });
    await expect(checkNothing()).rejects.toThrow();
    expect(cloud.calls.filter(({ operation }) => operation === "TransactWriteItems")).toHaveLength(
      2,
    );
  });
});

describe("settle", () => {
  it("looks again after a lost race, but not forever", async () => {
    const lost = Object.assign(new Error("lost"), {
      name: "TransactionCanceledException",
      CancellationReasons: [{ Code: "None" }, { Code: "ConditionalCheckFailed" }],
    });
    const once = vi.fn().mockRejectedValueOnce(lost).mockResolvedValue("done");
    expect(await settle(once)).toBe("done");
    expect(once).toHaveBeenCalledTimes(2);
    const always = vi.fn().mockRejectedValue(lost);
    await expect(settle(always)).rejects.toBe(lost);
    expect(always).toHaveBeenCalledTimes(8);
    const other = vi.fn().mockRejectedValue(new Error("other"));
    await expect(settle(other)).rejects.toThrow("other");
    expect(other).toHaveBeenCalledTimes(1);
  });
});

describe("settings", () => {
  it("names the one that is missing", () => {
    vi.stubEnv("VETO_KEY_ID", "");
    expect(() => setting("VETO_KEY_ID")).toThrow("VETO_KEY_ID is not set");
    vi.unstubAllEnvs();
  });
});

describe("troubleFor", () => {
  const nameOf = (id: string) => ({ a: "Kavya", b: "Tara", c: "Jai" })[id] ?? "Someone";
  const found = { givers: 2, recipients: 1, relax: [] };

  it("names the rules that would fix a draw", () => {
    const fixes = [
      { a: "a", b: "b" },
      { a: "a", b: "c" },
    ];
    expect(troubleFor({ ...found, cause: "rules", fixes }, 6, nameOf)).toBe(
      "2 people can give to only 1 person. Removing the rule for Kavya and Tara, or Kavya and Jai would fix it.",
    );
    expect(troubleFor({ ...found, cause: "swaps", fixes }, 6, nameOf)).toBe(
      "The pair rules leave no valid draw while no-swaps is on. Turn it off, or remove the rule for Kavya and Tara, or Kavya and Jai.",
    );
  });

  it("gives no numbers or names for private reasons", () => {
    const text = troubleFor({ ...found, cause: "private", fixes: [] }, 6, nameOf);
    expect(text).toBe(
      "No valid draw yet: private preferences are too tight. The people who can help have been asked privately.",
    );
  });

  it("offers at most three rules, or none when no single one helps", () => {
    const fixes = ["b", "c", "d", "e"].map((b) => ({ a: "a", b }));
    expect(troubleFor({ ...found, cause: "rules", fixes }, 6, nameOf)).toBe(
      "2 people can give to only 1 person. Removing the rule for Kavya and Tara, or Kavya and Jai, or Kavya and Someone would fix it.",
    );
    expect(troubleFor({ ...found, cause: "swaps", fixes: [] }, 6, nameOf)).toBe(
      "The pair rules leave no valid draw while no-swaps is on. Turn it off, or loosen a few pair rules.",
    );
  });

  it("is generic in a small circle or without a cause", () => {
    expect(troubleFor({ ...found, cause: "rules", fixes: [{ a: "a", b: "b" }] }, 4, nameOf)).toBe(
      GENERIC_TROUBLE,
    );
    expect(troubleFor(null, 9, nameOf)).toBe(GENERIC_TROUBLE);
  });
});
