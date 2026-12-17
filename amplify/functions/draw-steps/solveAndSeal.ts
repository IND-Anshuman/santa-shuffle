import { commit } from "../../../shared/receipt";
import { solve } from "../../../shared/solver";
import {
  asBlocked,
  changeCircle,
  circleRow,
  newSalt,
  participants,
  put,
  refuse,
  remove,
  rowsOf,
  sealPairing,
  secureRng,
  settle,
  task,
  transact,
  vetoesAmong,
} from "../_common";

export const handler = task("draw.solveAndSeal", ({ circleId, version }) =>
  settle(async () => {
    const circle = await circleRow(circleId);
    if (circle?.status !== "drawing" || circle.drawVersion !== version) return refuse("stale_run");
    if (circle.staged?.version === version) {
      const members = circle.staged.commitments.length;
      return { circleId, version, ok: true, counts: { members } };
    }

    const members = (await participants(circleId)).map(({ userId }) => userId).sort();
    const [rules, vetoes, stale] = await Promise.all([
      rowsOf("PublicRule", circleId),
      vetoesAmong(circleId, members),
      rowsOf("Sealed", circleId),
    ]);
    const counts = { members: members.length };
    const solved = solve({
      members,
      blocked: [...rules, ...asBlocked(vetoes)],
      noSwaps: circle.noSwaps,
      rng: secureRng,
    });
    if (!solved.ok) return { circleId, version, ok: false, counts };

    const { assignment } = solved;
    const pairings = members.map((giver) => ({
      giver,
      recipient: assignment.get(giver) as string,
      salt: newSalt(),
    }));
    const commitments = await Promise.all(pairings.map((pairing) => commit(circleId, pairing)));
    const seals = await Promise.all(
      pairings.map(async ({ giver, recipient, salt }) =>
        put("Sealed", {
          circleId,
          giverId: giver,
          sealed: await sealPairing(circleId, giver, { recipientId: recipient, salt }),
          version,
          expiresAt: circle.expiresAt,
        }),
      ),
    );
    await transact([
      changeCircle(circleId, {
        set: {
          staged: { version, kind: "draw", commitments, notify: members },
        },
        when: "#status = :drawing AND #drawVersion = :version AND attribute_not_exists(#staged)",
        values: { drawing: "drawing", version },
      }),
      ...seals,
      ...stale
        .filter(({ giverId }) => !assignment.has(giverId))
        .map(({ giverId }) => remove("Sealed", { circleId, giverId })),
    ]);
    return { circleId, version, ok: true, counts };
  }),
);
