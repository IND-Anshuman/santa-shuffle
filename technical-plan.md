# Sealed Santa: technical plan

This is the "how" to go with plan.md. plan.md says what we're building and why. This file says how we'll actually build it, in what order, and roughly how long each part should take. If something here disagrees with plan.md, plan.md wins on product decisions and this file wins on implementation details. Update whichever one is wrong.

Two of us are building this, so each day has a backend track and a frontend track that run side by side.

**Deadline: the event ends on 20 December, so everything has to be finished and deployed by the end of 19 December.** That gives us three days: 17, 18 and 19 December. 20 December is for submitting only, no new code. Section 14 has the day-by-day plan and what gets cut.

**Notifications are in-app and WhatsApp only for now. No email notifications.** The only email the app sends is the sign-in code from Cognito.

## 1. Stack and versions

- Node 20 LTS, npm (no yarn/pnpm, keeps Amplify Hosting builds simple)
- React 18 + Vite + TypeScript, strict mode on
- Amplify Gen 2 (`@aws-amplify/backend`, `@aws-amplify/backend-cli`, `aws-amplify` v6 on the client)
- AWS CDK v2 for the bits Amplify doesn't cover (Sealed table, Veto table, KMS keys, Step Functions)
- Vitest for unit tests, fast-check for property tests on the solver and heal logic
- React Router for screens, plain CSS with CSS variables for the design tokens, Motion (framer) only for the envelope and ring animations
- Region: `ap-south-1` (Mumbai). If the Bedrock model we want isn't there when we get to P2, call it cross-region from that one function. Not worth moving the whole stack for.

## 2. Repo layout

```
santa-shuffle/
  amplify/
    auth/resource.ts
    data/resource.ts          # GraphQL schema, custom queries and mutations
    functions/
      circle/                 # createCircle, joinCircle, leaveCircle, lobby, setRules
      vetoes/                 # setVetoes
      draw/                   # startDraw (kicks off Step Functions)
      draw-steps/             # validate, solveAndSeal, publishReceipt, notify, explain
      open/                   # openEnvelope, santaView
      heal/                   # previewHeal, confirmHeal, healStep
      reveal/                 # revealPairings
    custom/
      sealed.ts               # Sealed + Veto + Member + PublicRule tables, KMS keys
      workflows.ts            # DrawCircle and HealCircle state machines
    backend.ts
  shared/
    solver/                   # pure TS, no AWS imports
    heal/                     # pure TS
    receipt/                  # hashing + merkle, runs in Node and in the browser
    types.ts
  src/
    screens/                  # one folder per screen from plan.md
    components/
    lib/                      # api client wrappers, crypto helpers
    styles/tokens.css
  tests/
  amplify.yml
```

The rule for `shared/`: no AWS SDK, no React, no Node-only APIs. The receipt code has to run in the browser, and the solver has to be testable without mocking anything. Randomness gets passed in as a function so tests can seed it.

## 3. Data: who stores what

The main decision here is that **clients read some things directly, but every write that touches another person goes through a Lambda.** It's slower to build than letting Amplify generate everything, but the access rules we need ("only whoever drew me can read my wishlist") can't be expressed with Amplify's auth rules alone.

### Amplify models (client can read)

```ts
// amplify/data/resource.ts (sketch)
Circle: a.model({
  name: a.string().required(),
  budgetMin: a.integer(), budgetMax: a.integer(),
  currency: a.string().required(),
  revealDate: a.date().required(),
  shipByDays: a.integer().default(7),
  status: a.enum(['open', 'drawing', 'drawn', 'failed', 'revealed']),
  noSwaps: a.boolean().default(true),
  healMode: a.enum(['splice', 'ripple', 'full']),
  drawVersion: a.integer().default(0),
  organizerId: a.string().required(),
  memberIds: a.string().array(),
})
.authorization(allow => [allow.ownersDefinedIn('memberIds').to(['read'])]),

Wishlist: a.model({
  circleId: a.id().required(),
  items: a.json(),          // [{ title, link?, note? }]
  neverBuy: a.string().array(),
})
.identifier(['circleId', 'owner'])
.authorization(allow => [allow.owner()]),

Receipt: a.model({ /* circleId, version, root, commitments, prevRoot, changedCount */ })
.authorization(allow => [allow.ownersDefinedIn('memberIds').to(['read'])]),

Notice: a.model({ /* in-app notifications, one row per user per event */ })
.authorization(allow => [allow.owner().to(['read', 'delete'])]),
```

Circle is read-only from the client. `memberIds` is only ever changed by `joinCircle` / `leaveCircle`, which is why creation also goes through a mutation.

Wishlist is the only thing a client writes directly, and only its own.

### CDK tables (no GraphQL, functions only)

| Table | PK / SK | Notes |
| --- | --- | --- |
| Member | circleId / userId | name, city, leftAt, boughtAt, joinedAt |
| PublicRule | circleId / ruleId | a, b (member ids) |
| Veto | circleId / userId | KMS ciphertext of up to two member ids |
| Sealed | circleId / giverId | KMS ciphertext of `{recipientId, salt}`, version |

All four are on-demand billing with point-in-time recovery off (it's a side project). TTL attribute `expiresAt` on every table from day one, even though the 30-day delete is P2. Adding TTL later means backfilling rows, setting it from the start costs nothing.

Lobby, public rules and the Santa view all come from custom queries. The lobby polls every 4 seconds. A subscription would be nicer but auth on custom subscriptions in Gen 2 is fiddly and polling a 10-person list is fine.

## 4. Auth

1. Try Cognito's native email OTP first. Client side it's `signIn({ username: email, options: { authFlowType: 'USER_AUTH', preferredChallenge: 'EMAIL_OTP' } })`. The user pool needs the Essentials tier and `ALLOW_USER_AUTH` on the app client. If `defineAuth` doesn't expose these settings, override them in `backend.ts` on the L1 `CfnUserPool` / `CfnUserPoolClient`.
2. Cognito's default email sender caps at around 50 emails a day. That's only used for sign-in codes and is enough for testing and the demo. We are not setting up SES.
3. If OTP fights us for more than an hour, switch to email + password with a confirmation code. That's the default Amplify setup and takes ten minutes. We don't have time to fight this.

Name and city are not Cognito attributes. They live on the Member row, per circle, because people might use a different name in different friend groups.

## 5. Invites

- `createCircle` makes a random 128-bit invite token, stores its SHA-256 on the circle row, and returns the raw token once.
- Link format: `https://<domain>/join/<circleId>#<token>`. Token goes in the fragment so it never hits Amplify Hosting access logs.
- `joinCircle(circleId, token, name, city)` checks the hash, checks `status === 'open'`, checks the circle has fewer than 40 members, adds the caller to `memberIds` and writes a Member row. Once status leaves `open`, every invite link is dead, no extra work.
- WhatsApp share is just `https://wa.me/?text=<encoded message + link>`. QR code with the `qrcode` npm package, generated client side.

## 6. The solver (`shared/solver`)

Input: list of member ids, set of blocked pairs (public rules + vetoes, both directions), `noSwaps` flag, and an `rng(n)` that returns a secure int in `[0, n)`.

Output: either `{ ok: true, assignment: Map<giver, recipient> }` or `{ ok: false, blockers }` for the explainer.

Steps:

1. Build the allowed graph: `allowed(i, j) = i != j && !blocked(i, j)`.
2. Shuffle each adjacency list with `rng`, then run Hopcroft-Karp. With n under 50 this is instant, the shuffle is just so we don't always start from the same matching.
3. If the matching isn't perfect, return `ok: false` with the unmatched givers (section 7 uses them).
4. If `noSwaps` is on, break any 2-cycles: for each pair `i -> j, j -> i`, find a third giver `k` where swapping recipients with `i` keeps all three edges allowed and creates no new 2-cycle. If we can't fix it after a few hundred tries, fall back to a backtracking search over permutations with pruning. Groups are small so backtracking is fine.
5. Randomise: do `max(2000, 50 * n * n)` swap moves. Each move picks two givers at random and swaps their recipients if both new edges are allowed and (when `noSwaps`) no 2-cycle appears.

`rng` in Lambda uses `crypto.randomInt`. In tests it's a seeded PRNG so failures are reproducible. `Math.random` is banned in `shared/` with an ESLint rule.

Property tests (fast-check, 1000 runs each, random groups of 3 to 30 with random rules):

- every member gives exactly once and receives exactly once
- nobody draws themselves
- no blocked pair is used, in either direction
- no 2-cycles when `noSwaps` is on
- if the solver says `ok: false`, a brute-force check on small n (up to 8) agrees there's no valid assignment

Rough uniformity check (not a CI gate, just run it once): for n = 5 with no rules, run 100k draws and check all 44 derangements show up with roughly equal counts.

## 7. Why-not explainer

Runs when the solver returns `ok: false`.

**For the 19 December deadline we ship the simple version first:** the organizer sees "No valid draw with the current rules. Try removing a pair rule or ask people to loosen their private choices." That's enough to cover the P1 line. The full version below only gets built if 19 December has time left after heal and the receipt.

1. From the unmatched givers, walk alternating paths (non-matching edge out, matching edge back). The givers you reach are S, the recipients you reach are N(S). König guarantees `|N(S)| < |S|`.
2. For each public rule touching S, remove it and re-run matching. Any rule whose removal fixes things goes in the organizer's message by name ("Asha and Ravi are marked as a couple").
3. Remove all vetoes from members in S and re-run. If that fixes it and no single public rule does, the organizer gets "private preferences are too tight" with no names, and each member in S who has a veto gets a private Notice asking them to drop one.
4. Organizer message uses counts only: "4 people can only give to 3 possible people."

Watch out: step 3 tells the organizer that *someone* in a small group has a veto. For a 3-person circle that's basically a leak. Below 5 members we show the generic message only.

## 8. KMS and sealing

Two symmetric keys, one for pairings and one for vetoes. Keeping them separate means the open function can't read vetoes and the veto writer can't read pairings.

Payloads are tiny (a uuid and a 32-byte salt) so we call `Encrypt` directly. No envelope encryption needed.

Encryption context:

- pairings: `{ circleId, giverId, purpose: 'pairing' }`
- vetoes: `{ circleId, userId, purpose: 'veto' }`

The open function builds the context from the caller's own Cognito sub. So even if someone tricks it into reading another row, decrypt fails because the context doesn't match. That's the actual guarantee, not the IAM checks.

Key policy for the pairing key (sketch):

```json
{ "Sid": "Admin", "Principal": { "AWS": "arn:aws:iam::<acct>:root" }, "Action": "kms:*" }
{ "Sid": "Seal", "Principal": { "AWS": ["<solveAndSeal role>", "<healStep role>"] },
  "Action": "kms:Encrypt",
  "Condition": { "StringEquals": { "kms:EncryptionContext:purpose": "pairing" } } }
{ "Sid": "Open", "Principal": { "AWS": ["<open role>", "<healStep role>", "<reveal role>"] },
  "Action": "kms:Decrypt",
  "Condition": { "StringEquals": { "kms:EncryptionContext:purpose": "pairing" } } }
```

The root statement has to stay or we lock ourselves out of the key. That's also the "AWS account owner can still change it" limit plan.md already admits to.

plan.md says three roles can decrypt. In practice it's open, heal and reveal (reveal only runs after the reveal date and refuses otherwise). Update the privacy table in plan.md when we get here.

Logging: one shared `log()` helper that only accepts circleId, userId of the caller, step name and counts. No recipient ids, no wishlist text. Code review rule: any `console.log` in a function folder is a blocker.

## 9. Step Functions

### Important: no plaintext pairings in state

Standard workflows keep the full input and output of every state in execution history, readable in the console. So pairings must never pass between states. Solve and seal happen in the **same** Lambda, and states only pass `{ circleId, version, counts }`.

That merges plan.md's steps 2 and 3 into one task.

### DrawCircle

```
Validate         -> fails if < 3 active members or status != 'drawing'
SolveAndSeal     -> reads members, rules, decrypts vetoes, solves, encrypts and writes Sealed rows,
                    writes commitments to a staging field. Returns { ok, version } or { ok: false }
Choice ok?
  yes -> PublishReceipt -> builds merkle root, writes Receipt v1, sets Circle status 'drawn'
         Notify         -> Notice row for every member (in-app only)
  no  -> Explain        -> runs section 7, writes Notices, sets status 'failed'
Catch on any task -> SetFailed (status back to 'open' so the organizer can retry)
```

`startDraw` (the mutation) checks the caller is the organizer, flips status `open -> drawing` with a conditional write, bumps `drawVersion`, and calls `StartExecution` with name `${circleId}-v${drawVersion}`. Execution names are unique per state machine, so a double tap can't start two draws, and the conditional write catches it even earlier.

### HealCircle

```
HealStep  -> decrypt pairings in memory, pick decoys, re-solve, re-seal changed rows,
             return { changedCount, notifiedIds }
PublishReceipt -> append version n+1 with prevRoot
Notify    -> Notices only for notifiedIds
```

Same no-plaintext rule. `notifiedIds` is fine to pass because it only says *who changed*, not to whom.

### Notifications: in-app and WhatsApp

- **In-app:** every event writes a Notice row for each person it affects. The app shows an unread badge in the header and a banner on the circle screen ("Your envelope is ready", "Your recipient has changed, open your envelope again"). Notices are fetched on load and with the lobby poll.
- **WhatsApp:** after a successful draw the organizer gets a "Tell the group" button that opens `wa.me` with a ready message like "Envelopes are ready, open Sealed Santa to see who you got". The message never contains a name.
- **Heal is in-app only.** No WhatsApp button after a heal, because the organizer would need to message the changed people, and that tells the organizer who was picked as a decoy. The affected people see the banner next time they open the app.

### Wiring it into Amplify Gen 2

Build the state machines in `amplify/custom/workflows.ts` and call it from `backend.ts`. Known gotcha: if the state machine lives in its own stack and the `startDraw` function needs its ARN while the state machine needs the task function ARNs, CDK hits a circular dependency between nested stacks. Fix: create the state machine in the functions' stack (`Stack.of(backend.solveAndSeal.resources.lambda)`), or give all these functions `resourceGroupName: 'workflows'` so they land in one stack. Look at `aws-samples/aws-amplify-stepfunctions-example` before writing this.

**Fallback** (from plan.md): give Step Functions a two-hour timebox on 18 December. If DrawCircle isn't deploying and running by then, `startDraw` runs validate, solve, seal, publish and notify in one Lambda with a DynamoDB conditional write for idempotency. Heal then does the same in one Lambda too. The solve/seal/receipt code is the same either way, only the wiring changes, so nothing is wasted.

## 10. Ripple Heal (`shared/heal`)

Input: current assignment, leaving member X, mode, rules, bought set, rng.

Let G = giver to X, R = X's recipient.

- **splice:** G -> R. If that edge isn't allowed (G == R when 2-cycles were allowed, or a rule blocks it), fall back to ripple.
- **ripple (k = 2):**
  1. Candidates = active members, not X, not G, not bought, not R.
  2. Shuffle candidate pairs. For each pair (D1, D2):
     free recipients = { R, rec(D1), rec(D2) }, givers = { G, D1, D2 }.
     Try all 6 permutations. Keep the ones where every edge is allowed, D1 and D2 both get a different recipient than before, and no 2-cycle with the rest of the circle appears (if `noSwaps`).
     If any survive, pick one with rng and stop.
  3. No pair works -> try k = 1, then splice, then tell the organizer only full redraw is possible.
- **full:** run the solver on everyone left. Everyone gets notified.

Privacy meter numbers come from `previewHeal`, which runs the same logic in dry-run mode (nothing sealed) and returns:

- notified count (k + 1)
- cover as "1 in k+1"
- `weak: true` when fewer than 6 active members remain

Invariant tests (fast-check, random circles of 4 to 30, random dropouts and bought flags):

- after heal, still a valid assignment over the remaining members
- only G and the chosen decoys changed (ripple), only G (splice)
- no bought member ever changed
- rules and vetoes still hold

## 11. Draw receipt (`shared/receipt`)

- Per pairing: `c = SHA-256(circleId | giverId | recipientId | salt)`, salt is 32 random bytes, hex. Use `|` as separator and make sure ids are uuids so nobody can play games with the separator.
- Sort commitments as hex strings, build a binary Merkle tree (duplicate the last node on odd levels), root = top hash.
- Receipt row: `{ version, root, commitments[], prevRoot, changedCount, createdAt }`.
- After a heal, new commitments for changed rows only, new root over the full set, `prevRoot` points to the old one. `changedCount` = commitments in new set not in old set.

Without the salt, anyone could hash all n² possible pairs and match them to commitments. With it, commitments say nothing until reveal.

Reveal night:

1. `revealPairings` refuses before `revealDate` in the organizer's timezone (store an ISO date plus the organizer's IANA zone on the circle when it's created; it's one event, so one midnight for everyone). For the demo, make a circle with the reveal date set to the demo day. After that it decrypts everything and returns `{ giver, recipient, salt }[]` plus all receipt versions.
2. Browser uses `crypto.subtle.digest('SHA-256', ...)` to recompute each commitment and the root, checks the chain of `prevRoot`s, then the checks listed in plan.md. Each check maps to one ring link lighting up, so the animation is the verification, not a fake progress bar.
3. Own vetoes: the browser doesn't know them (they're encrypted server side). `revealPairings` returns the caller's own vetoes alongside, decrypted with their context, and the browser checks them.

Same `shared/receipt` code runs in Lambda (to build) and the browser (to verify). A unit test builds a receipt in Node and verifies it in a jsdom run to make sure they agree.

## 12. Frontend

Screens map one to one to plan.md's screen table. Route list:

```
/                       home, my circles
/new                    1. start a circle
/c/:id/invite           2. invite
/join/:id               3. join (token from location.hash)
/c/:id/me               4. wishlist and vetoes
/c/:id                  5. lobby / 6. draw / 7. envelope, switches on circle status
/c/:id/santa            santa view after opening
/c/:id/leave            8. dropout
/c/:id/reveal           9. reveal night
```

- Tokens in `src/styles/tokens.css` as CSS variables, straight from plan.md. Fraunces and Inter self-hosted via `@fontsource` so we don't depend on Google Fonts.
- Design at 390px first. Only real breakpoint is "wider than 720px, centre the card".
- Envelope: press-and-hold 800ms with a filling ring, then the seal cracks. Keyboard users get a regular button. With `prefers-reduced-motion`, the seal just fades.
- Every status uses icon + text, never just colour (cranberry/pine look similar to some colour-blind users).
- `src/lib/api.ts` wraps the generated Amplify client so screens never call `client.mutations.x` directly. Easier to mock in component tests.

## 13. Environments and deploys

- Each of us runs `npx ampx sandbox` against our own AWS profile while developing. Sandboxes are throwaway, delete them at the end of the day if not in use (KMS keys cost $1/month each even idle).
- `main` is connected to Amplify Hosting. Push to main = deploy. `amplify.yml` runs `npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID`, then `npm run build`.
- Work on short branches (`feat/solver`, `feat/envelope`), merge to main when it builds and tests pass. No long-lived dev branch.
- Commit messages: one short line, e.g. `add solver property tests`. No description body, no co-author lines.
- Set an AWS budget alert at $10 before the first deploy.

## 14. Timeline

We have three days: **Thu 17, Fri 18 and Sat 19 December.** Code freeze at 9 pm on 19 December. 20 December is for submitting only.

There's no slack in this, so the rule is simple: P0 must be live on the deployed URL by the end of 18 December. 19 December is Ripple Heal first, then the receipt and reveal, then everything else if there's time.

### Thu 17 December: core app up

| Backend | Frontend |
| --- | --- |
| Scaffold Amplify Gen 2, first deploy to Amplify Hosting from `main` | Vite app, router, tokens, fonts, layout shell |
| Auth: try email OTP, fall back to email + password after one hour | Sign-in screen |
| Circle model, Member table, `createCircle`, `joinCircle`, `lobby` | Screens 1, 2, 3 (create, invite with WhatsApp + QR, join) |
| Evening: solver + property tests (pure TS, no AWS) | Screens 4, 5 (wishlist, lobby polling) |

Done when: two phones can sign in and join the same circle on the deployed URL, and `npm test` is green for the solver.

### Fri 18 December: sealed draw (P0 done)

| Backend | Frontend |
| --- | --- |
| KMS keys, Sealed and Veto tables, `setVetoes` | Public rules UI, veto picker |
| DrawCircle state machine and `startDraw`. Two-hour timebox, then the single-Lambda fallback | Draw screen with progress strip |
| `openEnvelope`, `santaView` with the wishlist read check | Envelope (press and hold), Santa view |
| In-app Notices | Notice badge and banner, "Tell the group" WhatsApp button |

Done when: a full circle on real phones can draw, each person opens only their own envelope, and the Santa view shows the right wishlist. **This is P0. Nothing from 19 December starts until this works.**

### Sat 19 December: differentiators and freeze

| Time | Backend | Frontend |
| --- | --- | --- |
| Morning | Heal logic + invariant tests, `previewHeal`, `confirmHeal`, bought lock | Dropout screen, privacy meter, "I've bought it" toggle |
| Afternoon | Receipt built in draw and heal, `revealPairings` | Reveal page: verify in browser, ring lights up per check |
| Early evening | Simple why-not message | Explainer message on the draw screen |
| 7 to 9 pm | Section 15 checklist, fix only what it finds | Mobile pass, reduced motion check |
| 9 pm | Code freeze, final deploy from `main` | |

### What we're cutting

- **All of P2** (clue drip, reminders, question relay, Bedrock gift ideas, 30-day expiry). The TTL attribute still gets set on every row so expiry is a one-line switch later.
- **Email notifications.** In-app Notices and WhatsApp only.
- **The full why-not explainer.** We ship the simple message; the Hall-set version only if there's time.

If 19 December runs late, cut in this order and stop as soon as we're back on time:

1. Reveal ring animation becomes a plain list with a tick per check
2. Receipt chaining after a heal (keep the draw receipt, skip `prevRoot` links)
3. Simple why-not message becomes a generic error

Ripple Heal and everything in P0 are never cut (same rule as plan.md).

## 15. Before we call it done

- [ ] Grep CloudWatch logs for every test member's id: should only appear as a caller, never as a recipient
- [ ] Open DynamoDB console, Sealed and Veto tables show only ciphertext
- [ ] Open Step Functions console, execution history contains no recipient ids
- [ ] Try `openEnvelope` with another member's id via the AppSync console: fails
- [ ] Try `santaView` before the draw and as a non-member: fails
- [ ] Old invite link after the draw: fails
- [ ] Edit one Sealed row by hand, run reveal: verification goes red on that link
- [ ] Lighthouse on a mid-range Android: usable, no layout shift on the envelope
- [ ] Reduced motion on, screen reader on, go through the whole flow once
- [ ] Privacy table in plan.md matches what we actually built
