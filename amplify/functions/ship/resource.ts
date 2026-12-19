import { defineFunction } from "@aws-amplify/backend";

export const ship = defineFunction({
  name: "ship",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 15,
});
