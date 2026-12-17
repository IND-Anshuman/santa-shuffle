import type { BlockedPair, MemberId } from "../types";
import { pairUp, shortfall, type Options } from "./matching";
import { formRings } from "./rings";

const pairKey = (giver: MemberId, recipient: MemberId) => `${giver}\u0000${recipient}`;

export function buildBlockedLookup(
  blocked: BlockedPair[],
): (giver: MemberId, recipient: MemberId) => boolean {
  const keys = new Set(blocked.flatMap(({ a, b }) => [pairKey(a, b), pairKey(b, a)]));
  return (giver, recipient) => giver !== recipient && !keys.has(pairKey(giver, recipient));
}

export function optionsFor(members: MemberId[], blocked: BlockedPair[]): Options {
  const allowed = buildBlockedLookup(blocked);
  return members.map((giver) => [...members.keys()].filter((at) => allowed(giver, members[at])));
}

export interface Obstacle {
  stuck: number[];
  recipients: number;
  onlySwaps: boolean;
}

export function obstacleIn(options: Options, noSwaps: boolean): Obstacle | null {
  const matched = pairUp(options);
  const { givers, recipients } = shortfall(options, matched);
  if (givers.length > 0) {
    return { stuck: givers, recipients: recipients.length, onlySwaps: false };
  }
  const rings = noSwaps ? formRings(options, matched) : null;
  return rings && "stuck" in rings ? { stuck: rings.stuck, recipients: 0, onlySwaps: true } : null;
}
