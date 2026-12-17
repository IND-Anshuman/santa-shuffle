import type { HealInput, MemberId } from "../../../shared/types";
import {
  asBlocked,
  openAll,
  participants,
  refuse,
  rowsOf,
  secureRng,
  vetoesAmong,
  type CircleRow,
  type MemberRow,
} from "../_common";

export interface DrawnCircle {
  members: MemberRow[];
  salts: Map<MemberId, string>;
  healing: Omit<HealInput, "leaving" | "mode">;
}

export async function drawnCircle({ id, noSwaps }: CircleRow): Promise<DrawnCircle> {
  const [members, rules, sealed] = await Promise.all([
    participants(id),
    rowsOf("PublicRule", id),
    rowsOf("Sealed", id),
  ]);
  const ids = members.map(({ userId }) => userId);
  const [vetoes, pairings] = await Promise.all([vetoesAmong(id, ids), openAll(id, sealed)]);
  const assignment = new Map(pairings.map(({ giverId, recipientId }) => [giverId, recipientId]));
  const received = new Set(assignment.values());
  const isWhole =
    assignment.size === ids.length &&
    ids.every((member) => assignment.has(member) && received.has(member));
  if (!isWhole) return refuse("repair_in_progress");
  return {
    members,
    salts: new Map(pairings.map(({ giverId, salt }) => [giverId, salt])),
    healing: {
      assignment,
      blocked: [...rules, ...asBlocked(vetoes)],
      noSwaps,
      bought: new Set(members.filter(({ boughtAt }) => boughtAt).map(({ userId }) => userId)),
      rng: secureRng,
    },
  };
}

export function healable<T>(repair: () => T): T | undefined {
  try {
    return repair();
  } catch (error) {
    if (error instanceof Error && error.message === "no_valid_heal") return undefined;
    throw error;
  }
}
