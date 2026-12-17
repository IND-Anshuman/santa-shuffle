/**
 * heal function — previewHeal (dry-run) + confirmHeal (kicks off HealCircle SM).
 * technical-plan.md §9, §10. Owner: C2.
 */
import { defineFunction } from "@aws-amplify/backend";

export const heal = defineFunction({
  name: "heal",
  entry: "./handler.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 15,
});
