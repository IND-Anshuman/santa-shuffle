import { defineFunction } from "@aws-amplify/backend";

export const reveal = defineFunction({
  name: "reveal",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 25,
});
