/**
 * reveal function — revealPairings. technical-plan.md §11. Owner: C2.
 * Refuses before revealDate in the organizer's timezone. Then decrypts every pairing
 * and returns { giver, recipient, salt }[] + the caller's own vetoes + all receipts.
 */
import { defineFunction } from "@aws-amplify/backend";

export const reveal = defineFunction({
  name: "reveal",
  entry: "./handler.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 30,
});
