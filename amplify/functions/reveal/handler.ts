import { InvalidCiphertextException } from "@aws-sdk/client-kms";
import type { Reveal } from "../../../shared/api";
import { revealIsOpen } from "../../../shared/calendar";
import type { RevealedPair } from "../../../shared/types";
import {
  changeCircle,
  circleFor,
  openPairing,
  openVetoes,
  participants,
  refuse,
  resolver,
  rowsOf,
  settle,
  transact,
  type SealedRow,
} from "../_common";
import { hasStalled } from "../_common/workflow";
import { handler as release } from "../draw-steps/release";

async function unsealed({ circleId, giverId, sealed }: SealedRow): Promise<RevealedPair> {
  try {
    const { recipientId, salt } = await openPairing(circleId, giverId, sealed);
    return { giver: giverId, recipient: String(recipientId), salt: String(salt) };
  } catch (error) {
    const isTampered = error instanceof InvalidCiphertextException || error instanceof SyntaxError;
    if (isTampered) return { giver: giverId, recipient: "", salt: "" };
    throw error;
  }
}

function revealPairings({ circleId }: { circleId: string }, caller: string): Promise<Reveal> {
  return settle(async () => {
    let circle = await circleFor(circleId, caller);
    if (circle.status !== "drawn" && circle.status !== "revealed") return refuse("not_drawn_yet");
    if (!revealIsOpen(circle.revealDate, circle.revealTz, new Date())) return refuse("too_early");
    if (circle.healing && !hasStalled(circle)) return refuse("repair_in_progress");
    if (circle.healing || (circle.unsent && hasStalled(circle))) {
      await release({ circleId, version: circle.drawVersion });
      circle = await circleFor(circleId, caller);
    }
    if (circle.status === "drawn") {
      await transact([
        changeCircle(circleId, {
          set: { status: "revealed" },
          when: "#status = :drawn AND #drawVersion = :seen AND attribute_not_exists(#healing)",
          values: { drawn: "drawn", seen: circle.drawVersion },
        }),
      ]);
    }

    const [members, rules, vetoes, sealed, receipts] = await Promise.all([
      participants(circleId),
      rowsOf("PublicRule", circleId),
      rowsOf("Veto", circleId),
      rowsOf("Sealed", circleId),
      rowsOf("Receipt", circleId),
    ]);
    const mine = vetoes.find(({ userId }) => userId === caller);
    const vetoed = mine ? await openVetoes(circleId, caller, mine.sealed) : [];
    const seesAllRules = circle.organizerId === caller;
    return {
      circleId,
      pairs: await Promise.all(sealed.map(unsealed)),
      receipts: receipts.map(
        ({ version, root, commitments, prevRoot, changedCount, createdAt }) => ({
          version,
          root,
          commitments,
          prevRoot: prevRoot ?? null,
          changedCount,
          createdAt,
        }),
      ),
      publicRules: rules
        .filter(({ a, b }) => seesAllRules || a === caller || b === caller)
        .map(({ a, b }) => ({ a, b })),
      ownVetoes: vetoed.map((against) => ({ a: caller, b: against })),
      members: members.map(({ userId, name }) => ({ id: userId, name })),
    };
  });
}

export const handler = resolver({ revealPairings });
