import { defineFunction } from "@aws-amplify/backend";

export const open = defineFunction({
  name: "open",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 15,
});
