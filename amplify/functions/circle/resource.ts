import { defineFunction } from "@aws-amplify/backend";

export const circle = defineFunction({
  name: "circle",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 15,
});
