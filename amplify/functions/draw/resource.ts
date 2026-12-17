/**
 * startDraw function — the mutation that kicks off the DrawCircle state machine.
 * technical-plan.md §9. Owner: C1 (plumbing) + C2 (idempotency guard).
 * Checks organizer, flips status open->drawing with a conditional write, bumps
 * drawVersion, StartExecution with name `${circleId}-v${drawVersion}`.
 */
import { defineFunction } from "@aws-amplify/backend";

export const startDraw = defineFunction({
  name: "startDraw",
  entry: "./handler.ts",
  resourceGroupName: "workflows",
  timeoutSeconds: 15,
});
