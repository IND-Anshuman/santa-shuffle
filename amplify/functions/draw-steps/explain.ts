import { diagnose } from "../../../shared/solver";
import {
  changeCircle,
  circleRow,
  notice,
  participants,
  refuse,
  rowsOf,
  settle,
  task,
  transact,
  troubleFor,
  vetoesAmong,
} from "../_common";

export const handler = task("draw.explain", ({ circleId, version }) =>
  settle(async () => {
    const circle = await circleRow(circleId);
    if (!circle || circle.drawVersion !== version) return refuse("stale_run");
    if (circle.status === "failed") return { circleId, version };
    if (circle.status !== "drawing") return refuse("stale_run");

    const rows = await participants(circleId);
    const members = rows.map(({ userId }) => userId).sort();
    const names = new Map(rows.map(({ userId, name }) => [userId, name]));
    const present = new Set(members);
    const [rules, vetoes] = await Promise.all([
      rowsOf("PublicRule", circleId),
      vetoesAmong(circleId, members),
    ]);
    const found = diagnose({
      members,
      rules: rules
        .filter(({ a, b }) => present.has(a) && present.has(b))
        .map(({ a, b }) => ({ a, b })),
      vetoes,
      noSwaps: circle.noSwaps,
    });
    const trouble = troubleFor(found, members.length, (member) => names.get(member) ?? "Someone");
    await transact([
      changeCircle(circleId, {
        set: { status: "failed", trouble },
        when: "#status = :drawing AND #drawVersion = :version",
        values: { drawing: "drawing", version },
      }),
      notice(circle, circle.organizerId, "draw_failed", version, trouble),
      ...(found?.relax ?? []).map((member) => notice(circle, member, "veto_prompt", version)),
    ]);
    return { circleId, version };
  }),
);
