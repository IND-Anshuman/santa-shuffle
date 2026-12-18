# Deploying Sealed Santa to AWS

A start-to-finish guide. No prior Amplify experience assumed — follow the steps in order.

There are **two ways** to deploy, and you will likely use both:

- **Path A — Sandbox** (your own personal cloud copy). Best for development and for a
  live demo you control. One command, tears down just as easily. Start here.
- **Path B — Amplify Hosting** (Git-connected CI/CD). Best for the "real", shareable
  deployment: every push to a branch rebuilds the backend *and* the website
  automatically, with a public URL. Do this once Path A works.

Both deploy the **exact same backend** defined in `amplify/`. The difference is only
*who runs the deploy* — you from your laptop (A), or AWS from your Git repo (B).

---

## 0. What actually gets created

When you deploy, Amplify + CDK provision all of this for you, from the code in `amplify/`:

| Service | What it is here |
| --- | --- |
| **Cognito** | User sign-up / sign-in (email + password). |
| **AppSync** | The GraphQL API the frontend talks to. |
| **DynamoDB** | 4 managed model tables (Circle, Wishlist, Receipt, Notice) + 4 custom tables (Member, PublicRule, Veto, Sealed). All on-demand billing, point-in-time recovery, TTL on `expiresAt`. |
| **KMS** | 2 customer-managed keys (`alias/sealed-santa-pairing`, `alias/sealed-santa-veto`) that seal the draw. |
| **Lambda** | 13 functions (the API resolvers + the draw/heal step workers). |
| **Step Functions** | 2 state machines (`DrawCircle`, `HealCircle`). |
| **CloudWatch + SNS** | Dashboard, failure alarms, X-Ray tracing. |

> **Cost note:** everything here is serverless and on-demand, so an idle stack costs
> almost nothing (cents/month for the KMS keys). You are not billed for a running server.
> Teardown (section 7) removes it all.

---

## 1. Prerequisites (one-time)

Install these on your machine:

1. **Node.js 20 or newer** — check with:
   ```powershell
   node --version
   ```
   If it prints v20+ you are fine. (CI runs on 22 and 24.)

2. **The AWS CLI v2** — download from
   <https://aws.amazon.com/cli/>, then check:
   ```powershell
   aws --version
   ```

3. **An AWS account** you can log into as an administrator. A personal account is fine.

4. **The project dependencies** (run once, in the project folder):
   ```powershell
   npm install
   ```

---

## 2. Connect your machine to AWS (one-time)

Amplify deploys using whatever AWS credentials your terminal has. We'll set those up
with a named profile and pin the region to **ap-south-1 (Mumbai)** — the region this
project's tests assume.

### 2a. Create an access key

1. Sign in to the AWS Console.
2. Top-right menu → **Security credentials**.
3. Under **Access keys**, choose **Create access key** → *Command Line Interface (CLI)* →
   confirm → **Create**.
4. Copy the **Access key ID** and **Secret access key**. (You can only see the secret once.)

> Treat these like a password. Never commit them or paste them into code.

### 2b. Save them as a profile

Run this and paste the two values when prompted:

```powershell
aws configure --profile santa
```

When it asks:
- **AWS Access Key ID** → paste the key id
- **AWS Secret Access Key** → paste the secret
- **Default region name** → `ap-south-1`
- **Default output format** → `json`

### 2c. Tell this terminal to use that profile

```powershell
$env:AWS_PROFILE = "santa"
```

Verify it works — this should print your account number:

```powershell
aws sts get-caller-identity
```

> Set `$env:AWS_PROFILE` again each time you open a new terminal, or add it to your
> PowerShell profile so it's always on.

---

## 3. Path A — Deploy a personal sandbox

This is the fastest way to get the whole backend running in the cloud. From the project
folder:

```powershell
npx ampx sandbox
```

What happens:

1. The **first run bootstraps** your account/region for CDK (a one-time setup; it may
   take a couple of minutes and ask you to confirm).
2. It deploys every resource from section 0 into a stack named like
   `amplify-sealedsanta-<you>-sandbox`.
3. It writes **`amplify_outputs.json`** into the project root. This file tells the
   frontend where your API, Cognito pool, etc. live. *(It's gitignored — never commit it.)*
4. It then **watches** your `amplify/` files and re-deploys on save. Leave it running
   while you work; press **Ctrl-C** to stop watching (this does *not* delete anything).

First deploy takes roughly 5–10 minutes. When it finishes you'll see
`✔ Deployed` and the path to `amplify_outputs.json`.

> If the command exits with a bootstrap/permission error, see **Troubleshooting** below.

---

## 4. Run the frontend against your sandbox

With the sandbox deployed (so `amplify_outputs.json` exists), start the web app locally:

```powershell
npm run dev
```

Open the URL Vite prints (usually <http://localhost:5173>). You can now sign up with an
email, create a circle, and run a draw against your **real cloud backend**.

To build the production bundle instead:

```powershell
npm run build
```

The static site lands in `dist/`.

---

## 5. Verify the deployment is healthy

A quick tour in the AWS Console (keep the region switched to **ap-south-1**):

- **Step Functions** → open `DrawCircle`. Run a draw from the app, then watch the
  execution: every step should go green, and the execution input shows only
  `{ circleId, version }` — no names, no pairings. That's the privacy guarantee, visible.
- **CloudWatch → Dashboards** → `SealedSanta-...` → draw executions, Lambda errors, and
  `solveAndSeal` latency.
- **CloudWatch → X-Ray / Traces** → a draw shows an end-to-end trace across AppSync →
  Lambda → Step Functions.
- **DynamoDB → Tables** → open the `Sealed...` table. Items show a `sealed` blob — the
  ciphertext — never a plaintext recipient.
- **KMS → Customer managed keys** → you'll see the `pairing` and `veto` keys.

---

## 6. Path B — Amplify Hosting (shareable, auto-deploying)

Use this for the public, always-on deployment. AWS builds both the backend and the
website from your Git repo on every push.

1. Push the repo to GitHub (if it isn't already).
2. AWS Console → search **Amplify** → **Create new app** → **Host web app**.
3. Choose **GitHub**, authorize, and pick this repository + the branch (e.g. `main`).
4. Amplify auto-detects an Amplify Gen 2 app. Confirm the build settings — the defaults
   build the backend (`ampx pipeline-deploy`) and then the frontend (`npm run build`,
   output `dist`). No changes needed.
5. **Create app**. The first build takes ~10–15 minutes.
6. When it's done you get a public URL like
   `https://main.d1234abcd.amplifyapp.com`. Every future `git push` to that branch
   redeploys automatically.

> **IAM for the build:** Amplify Hosting creates a service role for itself. If the build
> fails on permissions, open the app's **Build settings → service role** and ensure it
> has the Amplify backend-deploy permissions (the console offers to create a suitable
> role for you — accept it).

> **Per-PR preview environments** (optional, great for the demo): in the Amplify app,
> enable **Previews** for pull requests. Each PR then gets its own temporary full-stack
> environment and URL.

---

## 7. Tearing it down (avoid charges)

**Sandbox (Path A):**
```powershell
npx ampx sandbox delete
```
This deletes the whole sandbox stack. Because the tables and KMS keys use a `DESTROY`
removal policy in this project, they are removed too — so **any data in a sandbox is gone
for good**. That's intended for dev; a production branch should switch those to `RETAIN`
first (see `amplify/custom/sealed.ts`).

**Amplify Hosting (Path B):** delete the app from the Amplify console (this removes its
backend stack and the hosted site).

---

## 8. Troubleshooting

**`Unable to resolve AWS account to use` / credentials errors**
Your terminal has no credentials. Re-run `$env:AWS_PROFILE = "santa"` and confirm
`aws sts get-caller-identity` works.

**`This CDK deployment requires bootstrap stack` / bootstrap errors**
Bootstrap the account/region once, then re-run the sandbox:
```powershell
npx ampx configure profile   # optional, interactive profile setup
```
`ampx sandbox` normally bootstraps on its own; if it can't, your IAM user may lack
permissions — use an account where you're an administrator for the hackathon.

**Deploy fails with an access-denied on IAM / KMS / CloudFormation**
The deploying user needs broad provisioning rights. On a personal account, attach the
`AdministratorAccess` policy to your IAM user (Console → IAM → Users → your user →
*Add permissions*).

**Wrong region**
If you see resources in the wrong place, your profile's region isn't `ap-south-1`. Fix
with `aws configure --profile santa` (set region `ap-south-1`) and redeploy.

**Frontend can't reach the backend / `amplify_outputs.json` missing**
Run `npx ampx sandbox` at least once so the file is generated, then `npm run dev`.

---

## 9. One-page quick reference

```powershell
# one-time
npm install
aws configure --profile santa          # region: ap-south-1
$env:AWS_PROFILE = "santa"

# deploy backend to your personal cloud + watch for changes
npx ampx sandbox

# run the site against it (new terminal, with AWS_PROFILE set)
npm run dev

# tear it all down
npx ampx sandbox delete
```
