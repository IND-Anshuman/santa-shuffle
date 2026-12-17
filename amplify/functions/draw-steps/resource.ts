/**
 * draw-steps — the Lambdas the DrawCircle state machine invokes. technical-plan.md §9.
 * Owner: C2 (bodies) + C1 (wiring into the SM).
 *
 * CRITICAL: solve and seal happen in the SAME Lambda (solveAndSeal) so plaintext
 * pairings never pass between states and never land in Step Functions execution history.
 * States only carry { circleId, version, counts }.
 */
import { defineFunction } from "@aws-amplify/backend";

export const validate = defineFunction({
  name: "validate",
  entry: "./validate.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 15,
});

export const solveAndSeal = defineFunction({
  name: "solveAndSeal",
  entry: "./solveAndSeal.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 60,
  memoryMB: 512,
});

export const publishReceipt = defineFunction({
  name: "publishReceipt",
  entry: "./publishReceipt.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 30,
});

export const notify = defineFunction({
  name: "notify",
  entry: "./notify.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 15,
});

export const explain = defineFunction({
  name: "explain",
  entry: "./explain.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 30,
});
