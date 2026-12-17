/**
 * open function — openEnvelope + santaView. technical-plan.md §8.
 * Owner: C2. Decrypts the caller's OWN sealed row using a context built from the
 * caller's Cognito sub, so a tricked read of another row fails on context mismatch.
 * santaView additionally checks the sealed pairing before returning the wishlist.
 */
import { defineFunction } from "@aws-amplify/backend";

export const open = defineFunction({
  name: "open",
  entry: "./handler.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 15,
});
