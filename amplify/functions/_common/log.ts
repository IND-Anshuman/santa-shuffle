/**
 * The ONLY logging helper backend functions may use. technical-plan.md §8.
 *
 * Accepts caller/circle ids, a step name and counts — never a recipient id and never
 * wishlist text. A raw console.log in a function folder is a review blocker (enforced
 * by the eslint override for amplify/functions/**).
 */
export interface LogFields {
  circleId?: string;
  caller?: string; // the caller's own Cognito sub — never a recipient
  step: string;
  counts?: Record<string, number>;
}

export function log(fields: LogFields): void {
  // Structured, recipient-free line. eslint-disable is intentional: this is the one
  // sanctioned sink.
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({ level: "info", ...fields }));
}
