import type { Rng } from "../types";
import { holdersOf, type Options } from "./matching";

const MOVES = 2000;

const hasSwap = (recipientOf: number[]): boolean =>
  recipientOf.some((recipient, giver) => recipientOf[recipient] === giver);

function turnAround(recipientOf: number[], giverOf: number[], start: number) {
  let person = start;
  do {
    const next = recipientOf[person];
    recipientOf[person] = giverOf[person];
    giverOf[person] = next;
    person = next;
  } while (person !== start);
}

function passAlong(
  options: Options,
  recipientOf: number[],
  giverOf: number[],
  noSwaps: boolean,
  rng: Rng,
): boolean {
  let patience = 4 * options.length;
  do {
    let giver = rng(options.length);
    const gap = recipientOf[giver];
    let lost = gap;
    let picked: number;
    do {
      const choices = options[giver];
      if (choices.length < 2 || patience-- === 0) return false;
      const pick = choices[rng(choices.length - 1)];
      picked = pick === lost ? choices[choices.length - 1] : pick;
      const displaced = giverOf[picked];
      recipientOf[giver] = picked;
      giverOf[picked] = giver;
      giver = displaced;
      lost = picked;
    } while (picked !== gap);
  } while (noSwaps && hasSwap(recipientOf));
  return true;
}

export function mix(options: Options, start: number[], noSwaps: boolean, rng: Rng): number[] {
  const size = options.length;
  let recipientOf = [...start];
  let giverOf = holdersOf(recipientOf);
  const moves = MOVES + rng(2);
  for (let move = 0; move < moves; move++) {
    if (rng(2) === 0) {
      turnAround(recipientOf, giverOf, rng(size));
      continue;
    }
    const tried = [...recipientOf];
    const held = [...giverOf];
    if (passAlong(options, tried, held, noSwaps, rng)) {
      recipientOf = tried;
      giverOf = held;
    }
  }
  return recipientOf;
}
