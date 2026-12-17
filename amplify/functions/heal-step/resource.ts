import { defineFunction } from "@aws-amplify/backend";

export const healStep = defineFunction({
  name: "healStep",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 60,
  memoryMB: 512,
});
