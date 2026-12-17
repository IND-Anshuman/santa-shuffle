import { assembleReceipt } from "../../../shared/receipt";
import { changeCircle, circleRow, put, refuse, rowsOf, settle, task, transact } from "../_common";

export const handler = task("workflow.publishReceipt", ({ circleId, version }) =>
  settle(async () => {
    const circle = await circleRow(circleId);
    if (!circle || circle.drawVersion !== version) return refuse("stale_run");
    const { staged } = circle;
    if (staged?.version !== version) {
      if (circle.status !== "drawn" || circle.healing) return refuse("stale_run");
      return { circleId, version };
    }

    const latest = (await rowsOf("Receipt", circleId)).at(-1);
    const receipt = await assembleReceipt(staged.commitments, {
      version: (latest?.version ?? 0) + 1,
      prevRoot: latest?.root ?? null,
      prevCommitments: latest?.commitments,
    });
    const { kind, notify } = staged;
    await transact([
      put(
        "Receipt",
        {
          __typename: "Receipt",
          circleId,
          ...receipt,
          memberIds: circle.memberIds,
          expiresAt: circle.expiresAt,
          updatedAt: receipt.createdAt,
        },
        { when: "attribute_not_exists(#circleId)" },
      ),
      changeCircle(circleId, {
        set: {
          status: "drawn",
          unsent: { version, kind, notify, leavingId: circle.healing?.leavingId },
        },
        drop: ["staged", "healing"],
        when: "#drawVersion = :version AND #staged.#version = :version",
        values: { version },
      }),
    ]);
    return { circleId, version, counts: { changed: receipt.changedCount } };
  }),
);
