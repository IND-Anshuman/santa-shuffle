import { defineFunction } from "@aws-amplify/backend";

export const vetoes = defineFunction({
  name: "vetoes",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 15,
});
