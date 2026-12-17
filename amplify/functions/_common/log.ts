export interface LogFields {
  step: string;
  circleId?: string;
  caller?: string;
  outcome?: string;
  counts?: Record<string, number>;
}

const WORD = /^[A-Za-z]+(?:[._][A-Za-z]+)*$/;
const ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const isId = (value: unknown): value is string =>
  typeof value === "string" && ID.test(value);

const word = (value: unknown) => {
  if (value === undefined) return undefined;
  return typeof value === "string" && WORD.test(value) ? value : "withheld";
};

const numbersIn = (counts: Record<string, number> = {}) => {
  const kept = Object.entries(counts).filter(
    ([name, count]) => WORD.test(name) && Number.isFinite(count),
  );
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
};

export function log({ step, circleId, caller, outcome, counts }: LogFields): void {
  console.log(
    JSON.stringify({
      level: "info",
      step: word(step),
      circleId: isId(circleId) ? circleId : undefined,
      caller: isId(caller) ? caller : undefined,
      outcome: word(outcome),
      counts: numbersIn(counts),
    }),
  );
}
