import type { MemberId } from "../../../shared/types";
import { refuse } from "./appsync";
import { circleRow, type CircleRow } from "./dynamo";

export async function circleFor(circleId: string, caller: MemberId): Promise<CircleRow> {
  const circle = await circleRow(circleId);
  if (!circle?.memberIds.includes(caller)) return refuse("circle_not_found");
  return circle;
}

export async function organizedBy(circleId: string, caller: MemberId): Promise<CircleRow> {
  const circle = await circleFor(circleId, caller);
  if (circle.organizerId !== caller) return refuse("organizer_only");
  return circle;
}
