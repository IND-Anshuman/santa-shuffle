import { changeCircle, circleRow, notice, settle, task, transact } from "../_common";

export const handler = task("workflow.notify", ({ circleId, version }) =>
  settle(async () => {
    const circle = await circleRow(circleId);
    const { unsent } = circle ?? {};
    if (!circle || unsent?.version !== version) return { circleId, version };
    const kind = unsent.kind === "draw" ? "envelope_ready" : "recipient_changed";
    await transact([
      changeCircle(circleId, {
        drop: ["unsent"],
        when: "#unsent.#version = :version",
        values: { version },
      }),
      ...unsent.notify.map((userId) => notice(circle, userId, kind, version)),
    ]);
    return { circleId, version, counts: { notified: unsent.notify.length } };
  }),
);
