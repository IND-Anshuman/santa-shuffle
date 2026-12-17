/**
 * circle function — createCircle / joinCircle / leaveCircle / setRules / lobby.
 * technical-plan.md §3, §5. Owner: C2. Routes on the GraphQL field name.
 * resourceGroupName 'workflows' keeps draw-related functions in one stack to avoid the
 * nested-stack circular dependency called out in §9.
 */
import { defineFunction } from "@aws-amplify/backend";

export const circle = defineFunction({
  name: "circle",
  entry: "./handler.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 15,
});
