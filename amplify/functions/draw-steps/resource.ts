import { defineFunction } from "@aws-amplify/backend";

export const validate = defineFunction({
  name: "validate",
  entry: "./validate.ts",
  resourceGroupName: "data",
  timeoutSeconds: 15,
});

export const solveAndSeal = defineFunction({
  name: "solveAndSeal",
  entry: "./solveAndSeal.ts",
  resourceGroupName: "data",
  timeoutSeconds: 60,
  memoryMB: 512,
});

export const publishReceipt = defineFunction({
  name: "publishReceipt",
  entry: "./publishReceipt.ts",
  resourceGroupName: "data",
  timeoutSeconds: 30,
});

export const notify = defineFunction({
  name: "notify",
  entry: "./notify.ts",
  resourceGroupName: "data",
  timeoutSeconds: 15,
});

export const explain = defineFunction({
  name: "explain",
  entry: "./explain.ts",
  resourceGroupName: "data",
  timeoutSeconds: 30,
});

export const release = defineFunction({
  name: "release",
  entry: "./release.ts",
  resourceGroupName: "data",
  timeoutSeconds: 30,
});
