import { FEWEST_TO_DRAW } from "../../../shared/api";
import { circleRow, participants, refuse, task } from "../_common";

export const handler = task("draw.validate", async ({ circleId, version }) => {
  const circle = await circleRow(circleId);
  if (circle?.status !== "drawing" || circle.drawVersion !== version) return refuse("stale_run");
  const members = (await participants(circleId)).length;
  if (members < FEWEST_TO_DRAW) return refuse("too_few_members");
  return { circleId, version, counts: { members } };
});
