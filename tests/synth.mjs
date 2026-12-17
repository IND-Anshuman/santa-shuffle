import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const out = mkdtempSync(join(tmpdir(), "santa-synth-"));
const context = {
  "amplify-backend-namespace": "santa",
  "amplify-backend-name": "local",
  "amplify-backend-type": "sandbox",
  "@aws-cdk/core:validateAgainstDefaultRules": true,
};

try {
  execFileSync(process.execPath, ["--import", "tsx", "amplify/backend.ts"], {
    stdio: "inherit",
    env: {
      ...process.env,
      AWS_REGION: "ap-south-1",
      CDK_OUTDIR: out,
      CDK_CONTEXT_JSON: JSON.stringify(context),
    },
  });
} catch (error) {
  process.exitCode = error.status ?? 1;
} finally {
  rmSync(out, { recursive: true, force: true });
}
