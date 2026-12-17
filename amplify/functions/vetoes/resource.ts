/**
 * vetoes function — setVetoes. Encrypts up to two member ids with the veto KMS key
 * under context { circleId, userId, purpose:'veto' }. technical-plan.md §8. Owner: C2.
 */
import { defineFunction } from "@aws-amplify/backend";

export const vetoes = defineFunction({
  name: "vetoes",
  entry: "./handler.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 15,
});
