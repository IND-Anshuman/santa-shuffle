import { defineFunction } from "@aws-amplify/backend";

export const startDraw = defineFunction({
  name: "startDraw",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 25,
});
