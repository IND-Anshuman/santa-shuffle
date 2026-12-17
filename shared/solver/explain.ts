import type { BlockedPair, DiagnoseInput, Diagnosis, Veto } from "../types";
import { obstacleIn, optionsFor } from "./options";

const isSamePair = (left: BlockedPair, right: BlockedPair) =>
  (left.a === right.a && left.b === right.b) || (left.a === right.b && left.b === right.a);

const distinct = (pairs: BlockedPair[]) =>
  pairs.filter((pair, at) => pairs.findIndex((other) => isSamePair(other, pair)) === at);

const asPair = ({ by, against }: Veto): BlockedPair => ({ a: by, b: against });

export function diagnose({ members, rules, vetoes, noSwaps }: DiagnoseInput): Diagnosis | null {
  const obstacle = (blocked: BlockedPair[]) => obstacleIn(optionsFor(members, blocked), noSwaps);
  const named = (found: { stuck: number[] }) => new Set(found.stuck.map((at) => members[at]));

  const open = obstacle(rules);
  if (open) {
    const stuck = named(open);
    const unique = distinct(rules);
    return {
      cause: open.onlySwaps ? "swaps" : "rules",
      givers: open.onlySwaps ? 0 : open.stuck.length,
      recipients: open.recipients,
      fixes: unique.filter(
        (rule) =>
          (stuck.has(rule.a) || stuck.has(rule.b)) &&
          !obstacle(unique.filter((other) => other !== rule)),
      ),
      relax: [],
    };
  }

  const hidden = obstacle([...rules, ...vetoes.map(asPair)]);
  if (!hidden) return null;
  const stuck = named(hidden);
  const near = vetoes.filter(({ by, against }) => stuck.has(by) || stuck.has(against));
  const decisive = near.filter(
    (veto) => !obstacle([...rules, ...vetoes.filter((other) => other !== veto).map(asPair)]),
  );
  const asked = decisive.length > 0 ? decisive : near;
  return {
    cause: "private",
    givers: 0,
    recipients: 0,
    fixes: [],
    relax: [...new Set(asked.map(({ by }) => by))],
  };
}
