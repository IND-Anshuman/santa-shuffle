import { defineFunction } from "@aws-amplify/backend";

export const heal = defineFunction({
  name: "heal",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 25,
});
