import type { Rng, SolveInput, SolveResult } from "../types";
import { pairUp, shortfall, type Options } from "./matching";
import { mix } from "./mixing";
import { optionsFor } from "./options";
import { formRings } from "./rings";

export { diagnose } from "./explain";
export { buildBlockedLookup } from "./options";

const TRIES = 20_000;

export function shuffle<T>(items: T[], rng: Rng): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function drawFromHat(options: Options, noSwaps: boolean, rng: Rng): number[] | null {
  const size = options.length;
  const allowed = options.map((recipients) => new Set(recipients));
  const hat = options.map((_, person) => person);
  const recipientOf = new Array<number>(size);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    let giver = 0;
    while (giver < size) {
      const at = giver + rng(size - giver);
      const recipient = hat[at];
      if (!allowed[giver].has(recipient)) break;
      if (noSwaps && recipient < giver && recipientOf[recipient] === giver) break;
      hat[at] = hat[giver];
      hat[giver] = recipient;
      recipientOf[giver++] = recipient;
    }
    if (giver === size) return recipientOf;
  }
  return null;
}

export function solve({ members, blocked, noSwaps, rng }: SolveInput): SolveResult {
  const options = optionsFor(members, blocked).map((recipients) => shuffle(recipients, rng));
  const refuse = (stuck: number[]): SolveResult => ({
    ok: false,
    blockers: stuck.map((at) => members[at]),
  });
  const accept = (recipientOf: number[]): SolveResult => ({
    ok: true,
    assignment: new Map(members.map((giver, at) => [giver, members[recipientOf[at]]])),
  });

  const matched = pairUp(options);
  const { givers } = shortfall(options, matched);
  if (members.length < 2 || givers.length > 0) return refuse(givers);

  const drawn = drawFromHat(options, noSwaps, rng);
  if (drawn) return accept(drawn);
  if (!noSwaps) return accept(mix(options, matched, noSwaps, rng));
  const rings = formRings(options, matched);
  if ("stuck" in rings) return refuse(rings.stuck);
  return accept(mix(options, rings.recipientOf, noSwaps, rng));
}
