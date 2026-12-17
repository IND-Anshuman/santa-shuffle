import { MOST_VETOES, type SavedVetoes } from "../../../shared/api";
import type { MemberId } from "../../../shared/types";
import {
  check,
  circleFor,
  openVetoes,
  participants,
  put,
  refuse,
  resolver,
  rowsOf,
  sealVetoes,
  settle,
  transact,
} from "../_common";

interface SetVetoesArgs {
  circleId: string;
  vetoedIds?: (MemberId | null)[] | null;
}

async function savedVetoes(
  circleId: string,
  caller: MemberId,
  present: Set<MemberId>,
): Promise<SavedVetoes> {
  const mine = (await rowsOf("Veto", circleId)).find(({ userId }) => userId === caller);
  const saved = mine ? await openVetoes(circleId, caller, mine.sealed) : [];
  return { vetoedIds: saved.filter((id) => present.has(id)) };
}

function setVetoes({ circleId, vetoedIds }: SetVetoesArgs, caller: string): Promise<SavedVetoes> {
  return settle(async () => {
    const circle = await circleFor(circleId, caller);
    const present = new Set((await participants(circleId)).map(({ userId }) => userId));
    if (!present.has(caller)) return refuse("not_taking_part");
    if (!vetoedIds) return savedVetoes(circleId, caller, present);

    if (circle.status === "drawing") return refuse("draw_in_progress");
    if (circle.status === "revealed") return refuse("circle_closed");
    const chosen = [...new Set(vetoedIds)].filter((id) => id !== null);
    if (chosen.length > MOST_VETOES || chosen.some((id) => id === caller || !present.has(id))) {
      return refuse("invalid_vetoes");
    }
    if (circle.status === "drawn") {
      if (!circle.stuck) return refuse("circle_closed");
      const saved = await savedVetoes(circleId, caller, present);
      if (chosen.some((id) => !saved.vetoedIds.includes(id))) return refuse("circle_closed");
    }
    await transact([
      check(
        "Circle",
        { id: circleId },
        {
          when: "#status = :was AND #drawVersion = :seen AND contains(#memberIds, :me)",
          values: { was: circle.status, seen: circle.drawVersion, me: caller },
        },
      ),
      put("Veto", {
        circleId,
        userId: caller,
        sealed: await sealVetoes(circleId, caller, chosen),
        expiresAt: circle.expiresAt,
      }),
    ]);
    return { vetoedIds: chosen };
  });
}

export const handler = resolver({ setVetoes });
