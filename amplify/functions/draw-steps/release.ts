import { changeCircle, circleRow, notice, settle, task, transact } from "../_common";
import { handler as notify } from "./notify";
import { handler as publishReceipt } from "./publishReceipt";

export const handler = task("workflow.release", ({ circleId, version }) =>
  settle(async () => {
    const run = { circleId, version };
    const circle = await circleRow(circleId);
    if (circle?.drawVersion !== version) return run;

    const isResealed = circle.staged?.kind === "heal";
    if (isResealed) await publishReceipt(run);
    if (isResealed || circle.unsent) await notify(run);
    else if (circle.status === "drawing") {
      await transact([
        changeCircle(circleId, {
          set: { status: "open" },
          drop: ["staged"],
          when: "#status = :drawing AND #drawVersion = :version",
          values: { drawing: "drawing", version },
        }),
        notice(circle, circle.organizerId, "draw_interrupted", version),
      ]);
    } else if (circle.healing) {
      await transact([
        changeCircle(circleId, {
          drop: ["healing"],
          when: "#healing.#version = :version AND attribute_not_exists(#staged)",
          values: { version },
        }),
        notice(circle, circle.organizerId, "heal_interrupted", version),
      ]);
    }
    return run;
  }),
);
