# Santa Shuffle

A Secret Santa app for friends who live in different cities. Nobody can see the pairings before reveal night, not even the organizer. On reveal night every phone checks that the draw was not changed. If someone drops out after the draw, only about three people get a new name, not the whole group.

## How it is used

1. The organizer creates a circle: a name, a budget range, a currency, a reveal date and how many days before the reveal gifts should be shipped.
2. They share one invite link, usually on WhatsApp. Friends open it, sign in with a one-time code sent to their email, and enter their name and city.
3. Each person writes a wishlist and a list of things they don't want. They can also block up to two people privately.
4. The organizer can add public pair rules, for example a couple who shouldn't draw each other, and can turn on "no swaps" so two people never give to each other.
5. The organizer presses Draw. Each person then opens a sealed envelope on their own phone and sees only their own recipient: their name, city, wishlist, the budget and the ship-by date.
6. Givers tick when they have bought the gift and when they have shipped it. The Santa page says when to post, worked out from the distance between the two cities. Givers can add the courier, a tracking number and a photo of the receipt. Recipients tick when their gift arrives. The organizer sees a checklist of who has posted, who added a receipt and who has received, without seeing who gives to whom, and can remind everyone who hasn't posted yet.
7. On reveal night everyone sees the full ring of who gave to whom. Each browser checks it against the receipt published at draw time.

## What makes it different

**The organizer is a member like everyone else.** Running the circle gives no special view of the pairings. Pairings are encrypted at rest and only four server functions can decrypt them.

**Proof that every gift went out.** A courier slip or tracking number shows where a parcel is going, so before reveal night only the giver can see theirs. The organizer sees three ticks per person: posted, receipt added, arrived. On reveal night the organizer and the person each gift was for can open the courier, tracking number and receipt photo, so nobody is quietly left without a gift.

**Private vetoes.** A person can block someone without the organizer or the blocked person finding out. Vetoes are encrypted with their own key.

**An explanation when no draw is possible.** If the rules and vetoes leave no valid draw, the app explains why in plain language. It names public rules when they are the cause. It never reveals a private veto: it only says private preferences are too tight.

**Ripple Heal.** When someone drops out after the draw, the organizer chooses one of three repairs:

- **Splice:** the dropout's Santa takes over the dropout's recipient. One person changes, but that person learns who the dropout was buying for.
- **Ripple (default):** two decoys are mixed in, so three givers get a new recipient. The person who lost their recipient can't tell which of the three new names was the dropout's, a 1 in 3 chance at best.
- **Full redraw:** everyone gets a new name and nothing leaks.

A privacy meter shows what each option costs, for example "3 of 9 notified, 1 in 3 cover". Someone who has already bought their gift is never picked as a decoy.

**A receipt anyone can check.** At draw time the server publishes a SHA-256 commitment for every pairing (circle id, giver, recipient and a random salt), combined into one Merkle root. On reveal night the browser recomputes every commitment and checks:

- everyone gives once and receives once
- nobody drew themselves
- every public rule held
- no pairing changed after the draw

A repair adds a new root linked to the previous one. It records how many pairings changed, not which. The receipt proves the draw wasn't edited afterwards. It cannot prove the draw itself was fair.

## How the draw works

A giver may give to a recipient when they are different people, no public rule links them, and neither has vetoed the other. Vetoes block both directions.

The solver first finds any valid assignment with bipartite matching. It then mixes that assignment with 2,000 random moves, each keeping every rule and veto valid, using a cryptographically secure random generator. With no-swaps turned on, a circle needs at least three people.

The draw runs as an AWS Step Functions workflow:

1. Validate the circle.
2. Solve and seal in a single Lambda, so plaintext pairings never appear in the workflow's history.
3. Publish the receipt.
4. Notify members, or explain why no draw was possible.

The workflow's input is only the circle id and a version number. Each step can safely run again, and pressing Draw twice cannot start two draws.

## Privacy

| Data | The member | Organizer | Other members |
| --- | --- | --- | --- |
| Who I give to | Me, after opening my envelope | No | No |
| Who gives to me | Nobody until reveal night | No | No |
| My wishlist | Me | Only if they drew me | Only the person who drew me |
| My private vetoes | Me | No | No |
| My courier, tracking number and receipt photo | Me | That I posted and added a receipt. The details after reveal night. | Only the person it was for, after reveal night |
| Public pair rules | Yes, if named in one | Yes | No |
| Receipt | Yes | Yes | Yes |

Each sealed pairing is encrypted with AWS KMS. The encryption context is the circle id and the giver id, so a copied record will not decrypt anywhere else. Only the open, heal, reveal and ship functions may decrypt it. Reveal refuses to run before the reveal date, and ship only opens pairings from then on, to show each person the parcel that was sent to them. Tracking numbers and receipt photos are encrypted under the same key, bound to the circle and the giver. Every key use is logged. Logs never contain recipient names.

The limit is that whoever owns the AWS account could change a key policy. The claim is that no member, organizer or copy of the database can reveal a pairing, and that every decryption leaves a record. It is not that nobody could ever see one.

## Things to play with

The site has two small toys. A short pop-up points each one out the first time someone visits.

- **The sleigh.** Santa's sleigh flies across the night sky on the home and sign-in pages. You can grab it, drag it anywhere and let go. It flies off in the direction and at the speed you threw it, then comes back around.
- **The snow.** Snow falls and settles on the top edges of cards, buttons and the ground, but never on a surface that has something above it. Press settled snow and drag to roll a snowball that grows as it rolls. Set a ball down gently and it stays. Drop it from a height or off a corner and it breaks. Stack a smaller ball on a bigger one, and the app checks the stack's balance with simple friction physics. A stable stack becomes a snowman.

Both toys are switched off for people who ask their system for reduced motion.

## Tech stack

| Part | What it uses |
| --- | --- |
| Frontend | React 19, TypeScript 6, Vite 8, React Router 7, Motion for animation, Lucide icons |
| Fonts | Fraunces for headings, Inter for body text, both self-hosted |
| Auth | Amazon Cognito, passwordless email one-time codes |
| API | AWS AppSync (GraphQL) through Amplify Data |
| Compute | AWS Lambda, Node.js |
| Orchestration | AWS Step Functions |
| Storage | Amazon DynamoDB, on-demand, with point-in-time recovery and TTL |
| Encryption | AWS KMS, two customer-managed keys |
| Monitoring | Amazon CloudWatch dashboard and alarms, SNS alerts, AWS X-Ray |
| Infrastructure as code | AWS Amplify Gen 2 and the AWS CDK, all in TypeScript |
| Tests | Vitest, fast-check for property tests, jsdom, moto for emulated AWS |

## Repository structure

```
.
├── src/                      The React app
│   ├── App.tsx               Routes and app-wide layers (snow, tips, toasts)
│   ├── main.tsx              Entry point
│   ├── screens/              One file per page
│   │   ├── SignIn.tsx        Email and one-time code
│   │   ├── Home.tsx          Your circles and the Christmas countdown
│   │   ├── NewCircle.tsx     Create a circle
│   │   ├── Join.tsx          Join from an invite link
│   │   ├── CircleHome.tsx    Lobby before the draw, envelope after it
│   │   ├── Invite.tsx        WhatsApp link and QR code
│   │   ├── Me.tsx            Your wishlist and private vetoes
│   │   ├── Rules.tsx         Pair rules, no-swaps and repair mode
│   │   ├── Santa.tsx         Your recipient, their wishlist, when to post, bought, shipped and receipt
│   │   ├── Leave.tsx         Drop out
│   │   ├── Heal.tsx          Repair options with the privacy meter
│   │   └── Reveal.tsx        Reveal ring and receipt checks
│   ├── components/           Shared UI: envelope, ring, sheets, illustrations, snow, tips
│   ├── lib/
│   │   ├── backend.ts        Picks the live backend or the demo at startup
│   │   ├── api.ts            Typed GraphQL calls and error codes
│   │   ├── live.ts           Maps server responses into the app's state
│   │   ├── store.ts          App state and actions, with the demo implementation
│   │   ├── seed.ts           Demo circles and members
│   │   ├── draw.ts           Client copy of the solver used by the demo
│   │   ├── receipt.ts        Receipt checks run in the browser
│   │   ├── snow.ts           Physics for the snowballs
│   │   ├── route.ts          Distance between cities and how many days a courier needs
│   │   ├── guide.ts          The first-launch guide's steps
│   │   └── ...               Formatting, shipping helpers, photo shrinking, random numbers
│   └── styles/               Design tokens, global styles, components, screens, responsive
├── shared/                   Code used by both the app and the backend
│   ├── solver/               Matching, mixing and the why-not explainer
│   ├── heal/                 Splice, Ripple and full-redraw repairs
│   ├── receipt/              Commitments, Merkle root and verification
│   ├── api.ts                Request and response types for every operation
│   └── calendar.ts           Reveal dates, ship-by dates and data expiry
├── amplify/                  The backend
│   ├── backend.ts            Wires functions, tables, keys, workflows and alarms together
│   ├── auth/resource.ts      Cognito with email one-time codes
│   ├── data/resource.ts      GraphQL schema: models and custom operations
│   ├── custom/
│   │   ├── sealed.ts         The four private tables and two KMS keys
│   │   └── workflows.ts      Draw and heal state machines
│   └── functions/            Lambda functions, one folder each
│       ├── access.ts         Every setting and permission each function needs
│       └── _common/          DynamoDB, KMS, AppSync, logging and notice helpers
├── tests/                    Unit, property, Lambda and browser tests
├── amplify.yml               Amplify Hosting build: backend, then frontend
└── .github/workflows/ci.yml  Continuous integration
```

## Backend in detail

### Lambda functions

| Function | Job |
| --- | --- |
| `circle` | Create, join, leave, set rules, mark bought, and the lobby view |
| `vetoes` | Save and read your own private vetoes, encrypted |
| `startDraw` | Start the draw workflow |
| `open` | Decrypt your own envelope and return your recipient and their wishlist |
| `heal` | Preview a repair with its privacy meter, and start it |
| `reveal` | Open all pairings, only on or after the reveal date |
| `ship` | Posted, receipt photo and arrived ticks, reminders, and the shipping details each person may see |
| `validate` | Draw step: check the circle can be drawn |
| `solveAndSeal` | Draw step: solve and encrypt in one place |
| `publishReceipt` | Draw and heal step: write the commitments and root |
| `notify` | Draw and heal step: in-app notices |
| `explain` | Draw step: build the why-not explanation |
| `release` | Clean-up when a workflow fails: reopen the draw or finish or drop a repair |
| `healStep` | Heal step: choose decoys, re-solve and reseal |

### Data

| Table | Where it lives | Holds |
| --- | --- | --- |
| Circle | GraphQL model | Name, budget, currency, reveal date, ship-by days, status, settings |
| Wishlist | GraphQL model | Items and the don't-buy list. The only data the app writes directly. |
| Receipt | GraphQL model | Commitments, root, previous root and number changed |
| Notice | GraphQL model | In-app notifications |
| Member | Custom table | Name, city, bought lock, leaving flag, posted, arrived, courier and encrypted tracking number |
| PublicRule | Custom table | Two member ids |
| Veto | Custom table | Encrypted list of up to two member ids |
| Sealed | Custom table | Encrypted recipient, salt and version for each giver |
| Proof | Custom table | Encrypted receipt photo for each giver, under 250 KB |

The custom tables stay out of the GraphQL schema, so they can't be queried through the API at all. Every table has a TTL on `expiresAt`, so circle data expires after the reveal.

### Operations

Every operation answers with JSON text. Refusals come back as short error codes, such as `circle_closed`, `too_early` or `envelope_changed`, and the app turns them into plain sentences.

| Operation | Purpose |
| --- | --- |
| `createCircle`, `joinCircle`, `leaveCircle` | Membership |
| `setRules`, `setVetoes` | Pair rules, no-swaps, repair mode, private vetoes |
| `lobby` | The circle's state. The app polls this while a draw or repair runs. |
| `startDraw` | Start the draw |
| `openEnvelope`, `santaView` | Your recipient, and the full Santa view |
| `setBought` | Lock your recipient once you've bought the gift |
| `previewHeal`, `confirmHeal` | Repair after someone leaves |
| `revealPairings` | All pairings, on or after the reveal date |
| `setShipped`, `saveProof`, `setReceived` | Posted with courier and tracking, receipt photo, arrived |
| `shipments`, `shipmentProof` | Your own posting, and after reveal night the ones you may see |
| `remindShippers` | Organizer reminds everyone who hasn't posted |

### Workflows

- **Draw:** `validate`, then `solveAndSeal`. If a draw was found, `publishReceipt` and `notify` follow. If not, `explain` runs.
- **Heal:** `healStep`, `publishReceipt`, `notify`.

Each step is safe to retry. Errors named `Refusal` are not retried, because they won't change. Anything that still fails goes to `release`. Without the state machines configured, the same steps run inside the starting function, which keeps local tests simple.

## Frontend in detail

- **Two data modes.** `src/lib/backend.ts` checks for `amplify_outputs.json` at build time. If it's there, the app uses the live API. If not, it runs a complete in-browser demo backed by `localStorage`, using the same solver, repair and receipt code. Every screen reads from one store, so the screens don't know which mode they're in.
- **Routes:**
  - `/` lists your circles, `/new` creates one and `/join/:id` joins one.
  - `/c/:id` is the circle page.
  - Under it are `invite`, `me`, `santa`, `rules`, `leave`, `heal` and `reveal`.
- **Layout.** It is designed for phones first. From 700px it switches to a two-column desktop layout with centred dialogs and a notification drawer.
- **First-launch guide.** On a first visit a small pop-up offers a seven-step guide in plain words, from joining a circle to reveal night. The question mark in the top bar, and a link on the sign-in page, bring it back. The toy tips wait until it has been seen or dismissed.
- **Accessibility.** Pages are labelled, focus moves sensibly in dialogs, and every animation respects reduced motion.

## Continuous integration

GitHub Actions runs two jobs on every push and pull request:

- **check**, on Node 22 and 24: lint, typecheck, tests with coverage, the production build, and a CDK synth of the whole backend.
- **emulated**: runs the Lambda tests against moto, an emulator for DynamoDB, KMS and Step Functions, so the functions are tested end to end without an AWS account.

## Running it locally

You need Node.js 22 or newer.

```
npm install
npm run dev
```

Without a backend the app runs as an in-browser demo with sample circles, so every screen works with no AWS account. Sign in as `aarav@example.com` with any six digits. The flask icon in the header lets you view a circle as any member, jump to reveal night, or tamper with the sealed table to see the reveal checks catch it.

To run against a real backend, configure AWS credentials, then deploy a personal sandbox:

```
npx ampx sandbox
```

This deploys the stack and writes `amplify_outputs.json` to the project root. While that file exists, `npm run dev` talks to the real backend. Set `VITE_BACKEND=mock` to force the demo anyway. Remove the sandbox with `npx ampx sandbox delete`.

## Tests

```
npm run lint
npm run typecheck
npm test
```

The tests include:

- **Solver property tests:** every draw is valid, and rules, vetoes and no-swaps always hold.
- **Repair invariant tests:** everyone still has exactly one giver and one recipient, and only the chosen people change.
- **Receipt tests:** the commitments and root are rebuilt and checked.
- **Lambda tests** against the API contract.
- **Frontend tests** for both data modes.

CI runs them on Node 22 and 24.

## Deploying

The repository is set up for Amplify Hosting. `amplify.yml` deploys the backend with `ampx pipeline-deploy` and then builds the frontend into `dist`. Connect the repository in the Amplify console and every push to the connected branch redeploys both.

## Known limits

- Posting dates come from the straight-line distance between about 60 Indian cities. For any other city the app falls back to the circle's ship-by date.
- Courier sites don't take a tracking number in the link, so "Track" copies the number and opens the courier's tracking page to paste it in.
- In a very small circle, or one with many pair rules, one opened envelope can narrow down other pairings.
- Email codes come from Cognito's default sender, which has a low daily limit. A larger launch should send them through Amazon SES.

## License

MIT
