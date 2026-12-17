import type { CircleRules } from "../../../shared/api";
import type { BlockedPair, HealMode } from "../../../shared/types";
import {
  changeCircle,
  check,
  organizedBy,
  participants,
  put,
  refuse,
  remove,
  rowsOf,
  settle,
  transact,
} from "../_common";

const LARGEST_BATCH = 99;
const HEAL_MODES: HealMode[] = ["splice", "ripple", "full"];

type Asked = Partial<CircleRules>;

export const isHealMode = (value: unknown): value is HealMode =>
  HEAL_MODES.includes(value as HealMode);

export const ruleIdOf = ({ a, b }: BlockedPair) => [a, b].sort().join("|");

const isPair = (value: unknown): value is BlockedPair => {
  const { a, b } = (value ?? {}) as Partial<BlockedPair>;
  return typeof a === "string" && typeof b === "string" && a !== b;
};

function readRules(given: unknown): Asked {
  let rules = given;
  if (typeof rules === "string") {
    try {
      rules = JSON.parse(rules);
    } catch {
      return refuse("invalid_rules");
    }
  }
  if (typeof rules !== "object" || rules === null) return refuse("invalid_rules");
  const { pairs, noSwaps, healMode } = (Array.isArray(rules) ? { pairs: rules } : rules) as Asked;
  if (pairs !== undefined && !(Array.isArray(pairs) && pairs.every(isPair)))
    refuse("invalid_rules");
  if (noSwaps !== undefined && typeof noSwaps !== "boolean") refuse("invalid_rules");
  if (healMode !== undefined && !isHealMode(healMode)) refuse("invalid_heal_mode");
  return { pairs, noSwaps, healMode };
}

export function setRules(
  { circleId, rules }: { circleId: string; rules: unknown },
  caller: string,
): Promise<CircleRules> {
  const asked = readRules(rules);
  return settle(async () => {
    const circle = await organizedBy(circleId, caller);
    if (circle.status === "drawing") return refuse("draw_in_progress");
    if (circle.status === "revealed") return refuse("circle_closed");

    const [existing, members] = await Promise.all([
      rowsOf("PublicRule", circleId),
      participants(circleId),
    ]);
    const present = new Set(members.map(({ userId }) => userId));
    const isCurrent = ({ a, b }: BlockedPair) => present.has(a) && present.has(b);
    if (!(asked.pairs ?? []).every(isCurrent)) return refuse("invalid_rules");
    const current = existing.filter(isCurrent);
    const wanted = new Map((asked.pairs ?? current).map((pair) => [ruleIdOf(pair), pair]));
    const saved = new Set(existing.map(({ ruleId }) => ruleId));
    const added = [...wanted.keys()].filter((ruleId) => !saved.has(ruleId));
    const isDrawn = circle.status === "drawn";
    const tightens = added.length > 0 || (asked.noSwaps && !circle.noSwaps);
    const loosens =
      current.some(({ ruleId }) => !wanted.has(ruleId)) ||
      (asked.noSwaps === false && circle.noSwaps);
    if (isDrawn && (tightens || (loosens && !circle.stuck))) return refuse("circle_closed");
    const writes = [
      ...added.map((ruleId) => {
        const [a, b] = ruleId.split("|");
        return put("PublicRule", { circleId, ruleId, a, b, expiresAt: circle.expiresAt });
      }),
      ...existing
        .filter(({ ruleId }) => !wanted.has(ruleId))
        .map(({ ruleId }) => remove("PublicRule", { circleId, ruleId })),
    ];

    const unchanged = {
      when: "#status = :was AND #drawVersion = :seen AND #rulesVersion = :edited",
      values: { was: circle.status, seen: circle.drawVersion, edited: circle.rulesVersion },
    };
    while (writes.length > LARGEST_BATCH) {
      await transact([
        check("Circle", { id: circleId }, unchanged),
        ...writes.splice(0, LARGEST_BATCH),
      ]);
    }
    await transact([
      changeCircle(circleId, {
        ...unchanged,
        set: {
          noSwaps: asked.noSwaps,
          healMode: asked.healMode,
          status: isDrawn ? undefined : "open",
          rulesVersion: circle.rulesVersion + 1,
        },
        drop: loosens ? ["trouble", "stuck"] : ["trouble"],
      }),
      ...writes,
    ]);
    const pairs = [...wanted.keys()].map((ruleId) => {
      const [a, b] = ruleId.split("|");
      return { a, b };
    });
    return {
      pairs,
      noSwaps: asked.noSwaps ?? circle.noSwaps,
      healMode: asked.healMode ?? circle.healMode,
    };
  });
}
