/**
 * heal-step — the Lambda the HealCircle state machine invokes. technical-plan.md §9, §10.
 * Owner: C2. Decrypts pairings in memory, picks decoys, re-solves, re-seals ONLY changed
 * rows, returns { changedCount, notifiedIds }. notifiedIds says who changed, not to whom.
 */
import { defineFunction } from "@aws-amplify/backend";

export const healStep = defineFunction({
  name: "healStep",
  entry: "./handler.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 60,
  memoryMB: 512,
});
