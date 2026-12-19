import { heal } from "../../../shared/heal";
import { commit } from "../../../shared/receipt";
import {
  changeCircle,
  circleRow,
  newSalt,
  put,
  refuse,
  remove,
  sealPairing,
  settle,
  SHIPPING,
  task,
  transact,
  update,
} from "../_common";
import { drawnCircle, healable } from "../heal/drawn";

export const handler = task("heal.reseal", ({ circleId, version }) =>
  settle(async () => {
    const circle = await circleRow(circleId);
    if (circle?.status !== "drawn" || circle.drawVersion !== version) return refuse("stale_run");
    const done = circle.staged ?? circle.unsent;
    if (done?.version === version) {
      return { circleId, version, counts: { changed: done.notify.length } };
    }
    if (circle.healing?.version !== version) return refuse("stale_run");

    const { leavingId, mode } = circle.healing;
    const { salts, healing } = await drawnCircle(circle);
    const {
      assignment,
      changed,
      mode: used,
    } = healable(() => heal({ ...healing, leaving: leavingId, mode })) ?? refuse("no_valid_heal");
    if (used === "full" && mode !== "full") return refuse("needs_full_redraw");

    const resealed = new Set(changed);
    const pairs = [...assignment].map(([giver, recipient]) => ({
      giver,
      recipient,
      salt: resealed.has(giver) ? newSalt() : (salts.get(giver) as string),
    }));
    const commitments = await Promise.all(pairs.map((pair) => commit(circleId, pair)));
    const seals = await Promise.all(
      pairs
        .filter(({ giver }) => resealed.has(giver))
        .map(async ({ giver, recipient, salt }) =>
          put("Sealed", {
            circleId,
            giverId: giver,
            sealed: await sealPairing(circleId, giver, { recipientId: recipient, salt }),
            version,
            expiresAt: circle.expiresAt,
          }),
        ),
    );

    const orphan = [...healing.assignment].find(([, recipient]) => recipient === leavingId)?.[0];
    const mayHaveBought = (giver: string) => used === "full" || giver === orphan;
    const seat = circle.memberIds.indexOf(leavingId);
    const staysListed = leavingId === circle.organizerId;
    await transact([
      changeCircle(circleId, {
        set: {
          staged: { version, kind: "heal", commitments, notify: changed },
        },
        drop: staysListed ? [] : [`memberIds[${seat}]`],
        when: `#healing.#version = :version AND attribute_not_exists(#staged) AND #memberIds[${seat}] = :leaving`,
        values: { version, leaving: leavingId },
      }),
      ...seals,
      remove("Sealed", { circleId, giverId: leavingId }),
      remove("Veto", { circleId, userId: leavingId }),
      update(
        "Member",
        { circleId, userId: leavingId },
        { set: { leftAt: new Date().toISOString() }, drop: ["leavingAt", "boughtAt", ...SHIPPING] },
      ),
      ...changed.map((giver) =>
        update(
          "Member",
          { circleId, userId: giver },
          {
            set: { resealed: version },
            drop: ["boughtAt", ...SHIPPING],
            when: mayHaveBought(giver)
              ? "attribute_exists(#userId)"
              : "attribute_exists(#userId) AND attribute_not_exists(#boughtAt)",
          },
        ),
      ),
    ]);
    return { circleId, version, counts: { changed: changed.length } };
  }),
);
