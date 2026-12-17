# Sealed Santa

A Secret Santa app for friends spread across different cities. Nobody can peek at the pairings, the draw can be verified, and a late dropout re-routes about three people instead of everyone.

## What we are building

A group organizer creates a circle, shares one WhatsApp link, and friends join with an email code. Each person adds a private wishlist and, optionally, up to two private vetoes. The organizer presses Draw, and every person opens a sealed envelope on their own phone to see who they are buying for. The organizer has no special view of the pairings.

Three things set it apart from a plain draw app:

1. **Ripple Heal.** If someone drops out after the draw, only about three people change, with decoys so the affected giver cannot tell whose recipient they inherited. A privacy meter shows how much cover the repair gives.
2. **Verifiable receipt.** At draw time we publish commitments to every pairing. On reveal night each browser checks that nothing was changed after the draw.
3. **Private vetoes with a plain-language explainer.** A person can block someone without the organizer or the blocked person knowing. If no valid draw exists, the app explains why without exposing anyone's veto.

## Features

| Priority | Feature |
| --- | --- |
| P0 | Create a circle: name, budget range, currency, reveal date |
| P0 | Join by link with an email one-time code, name and city |
| P0 | Private wishlist, visible only to whoever drew you |
| P0 | Public pair rules (couples, housemates) plus up to two private vetoes per person |
| P0 | The draw: Step Functions workflow with a Lambda solver |
| P0 | Sealed envelope: each person opens only their own result |
| P0 | Santa view: recipient, city, wishlist, budget, ship-by date |
| P1 | Ripple Heal with privacy meter |
| P1 | Draw receipt verified in the browser |
| P1 | Why-not explainer when no draw is possible |
| P1 | Reveal night: the ring lights up link by link with live verification ticks |
| P2 (cut for now) | Clue drip and "guess your Santa" |
| P2 (cut for now) | Ship-by reminders (EventBridge Scheduler) |
| P2 (cut for now) | Anonymous question relay between Santa and recipient |
| P2 (cut for now) | Gift ideas from the wishlist inside the budget (Bedrock, labelled as AI) |
| P2 (cut for now) | Delete all circle data 30 days after reveal (DynamoDB TTL) |

**Deadline:** the event ends on 20 December, so we finish on 19 December. With three days (17 to 19 December), all of P2 is cut for now. The why-not explainer ships as a simple message first, and the full version only if there's time. P0 and Ripple Heal always stay.

**Notifications:** in-app and WhatsApp only for now, no email notifications. The only email the app sends is the sign-in code.

## How it works

### The draw

- A giver `i` may give to `j` when they are different people, no public rule links them, and neither has vetoed the other. Vetoes block both directions.
- Find any valid assignment with bipartite matching (Hopcroft-Karp), then randomise it with a few thousand swap moves: swap two givers' recipients if both new edges are allowed and, when the no-swaps rule is on, nobody ends up giving to each other.
- Use a secure random generator, not `Math.random`. The result is close to uniform, not provably uniform.
- With no-swaps on, a circle needs at least three people.

### Why-not explainer

If no assignment exists, walk alternating paths to find a set S of givers whose allowed recipients number fewer than |S|, then test removing each public rule to see which one fixes it. The organizer sees counts and public rules only. If private vetoes are part of the blockage, the organizer is told only that private preferences are too tight, and each affected member gets a private prompt to relax one veto.

### Ripple Heal

When person X drops out, let G be who gave to X and R be who X gave to.

- **Splice (k = 0):** G now gives to R. One person changes, but G can infer that R was X's recipient.
- **Ripple (k = 2, default):** pick two decoys who have not marked their gift as bought. Re-draw receivers among G and the decoys over the same three free recipients, forcing each decoy's recipient to change when the rules allow. Three people are notified, and G's chance of guessing R is about 1 in 3.
- **Full redraw (safe mode):** everyone changes and nothing leaks.

The organizer picks the mode. The app shows a privacy meter such as "3 of 9 notified, 1-in-3 cover". With fewer than six members left the cover is weak and the meter says so. Members who tick "I've bought it" are never chosen as decoys.

### Draw receipt

For each pairing, publish `SHA-256(circleId | giverId | recipientId | salt)`, sorted into one Merkle root. On reveal night the pairings and salts are opened and each browser recomputes the hashes and checks that:

- every member gives once and receives once,
- nobody drew themselves,
- public rules held,
- no pairing changed after publication,
- the revealed pairings respect that person's own private vetoes.

After a heal, a new root is appended that links to the previous one and records how many pairings changed, not which. The receipt does not prove the randomness was unbiased.

## Privacy model

| Data | The member | Organizer | Other members | AWS account owner |
| --- | --- | --- | --- | --- |
| Who I give to | Me, after opening | No | No | Ciphertext only; Lambda roles can decrypt; CloudTrail logs each use |
| Who gave to me | Nobody until reveal | No | No | Same |
| Wishlist | Owner | Only if they drew me | Only the person who drew me | Readable, scoped by a function |
| Private vetoes | Me | No | No | Encrypted |
| Public pair rules | If named in one | Yes | No | Readable |
| Receipt | Yes | Yes | Yes | Readable |

Each sealed record is encrypted with KMS using an encryption context of circle id and giver id, so a copied ciphertext will not decrypt elsewhere. The key policy grants Decrypt to the open, heal and reveal function roles only, and reveal refuses to run before the reveal date. Vetoes use a separate key. Logs never contain recipient names.

The honest limit: the person who owns the AWS account can still edit a key policy. The claim is "no member, organizer or database screenshot reveals a pairing, and every key use is audited", not "nobody can ever see it".

Other controls: invite links stop working once the draw runs, dropping out takes one tap, and wishlist reads go through a function that checks the sealed pairing.

## Architecture

```mermaid
flowchart TD
  App[React app on Amplify Hosting] --> Cognito[Cognito: email code sign-in]
  App --> AppSync[AppSync API via Amplify Data]
  AppSync --> Lambda[Lambda: solver, seal, open, heal, receipt]
  Scheduler[EventBridge Scheduler] --> Lambda
  Lambda <--> SFN[Step Functions: DrawCircle, HealCircle]
  Lambda --> Bedrock[Bedrock, optional]
  Lambda --> KMS[KMS key]
  Lambda --> Sealed[(DynamoDB: sealed pairings)]
  Lambda --> Tables[(DynamoDB: app tables)]
```

- **Frontend:** React, Vite and TypeScript on Amplify Hosting, built phone-first.
- **Backend:** Amplify Gen 2 (code-first TypeScript). Use Gen 2 only; the Gen 1 CLI is in maintenance mode.
- **Custom resources:** the Sealed table, KMS key and Step Functions state machines are added with the CDK in `amplify/backend.ts`. The Sealed table stays out of the GraphQL schema so it never appears in the API.
- **Mutations:** Draw, Open and Heal are custom mutations backed by Lambda functions.
- **Sample to follow:** `aws-samples/aws-amplify-stepfunctions-example` shows Step Functions as an Amplify Gen 2 custom resource.

### DrawCircle workflow

1. Validate the circle: at least three active members.
2. Solve and seal in the same function, so plaintext pairings never pass between states (Step Functions keeps every state's input and output in its history). If there is no valid draw, go to step 5.
3. Publish the receipt.
4. Notify members in the app that their envelope is ready. The organizer gets a "Tell the group" WhatsApp button with a message that names nobody.
5. On failure, show the why-not explainer.

The execution name is the circle id plus a version number, so pressing Draw twice cannot start two draws.

### HealCircle workflow

1. Open the sealed pairings in memory, choose decoys, re-solve over the affected givers and re-seal only the changed pairings, all in one function.
2. Append a receipt linked to the previous root.
3. Notify exactly the people whose recipient changed, in the app only. No WhatsApp message here, because the organizer would have to message them and would learn who the decoys were.

### Data model

| Table | Key | Holds | Readable by |
| --- | --- | --- | --- |
| Circle | circleId | Name, budget range, currency, reveal date, ship-by days, status, no-swaps flag, heal mode | Members |
| Member | circleId, userId | Display name, city, left flag, bought lock | Members see name and city |
| PublicRule | circleId, ruleId | Two member ids | Organizer and the two people named |
| Veto | circleId, userId | Encrypted list of up to two member ids | Nobody; the solver opens it in memory |
| Wishlist | circleId, userId | Items, links, never-buy list | Owner and whoever drew them, through a function |
| Sealed | circleId, giverId | Encrypted recipient id, salt, version | Three Lambda roles only |
| Receipt | circleId, version | Root, commitments, previous root, number changed | Members |

## Look and feel

Direction: **midnight post office**. Cream paper cards on a deep navy night, a cranberry wax seal for everything secret, marigold as the warm accent. Phone-first at 390 px wide, one primary action per screen.

| Token | Value |
| --- | --- |
| Night | `#14182B` |
| Paper | `#FBF6EC` |
| Cranberry | `#B3263E` |
| Pine | `#1F5B4A` |
| Marigold | `#F2A93B` |
| Fonts | Fraunces for headings, Inter for text |

| Screen | What the person does |
| --- | --- |
| 1. Start a circle | Names it, sets budget, currency and reveal date |
| 2. Invite | Shares on WhatsApp or shows a QR code |
| 3. Join | Enters an email code, name and city |
| 4. Wishlist and vetoes | Adds gift ideas, a never-buy list and up to two private vetoes |
| 5. Lobby | Watches friends arrive as avatars drop into an empty ring |
| 6. The draw | Organizer presses Draw; name cards riffle onto the ring with a progress strip |
| 7. Sealed envelope | Presses and holds to break the wax seal on their own phone |
| 8. Dropout | Taps "I can't make it"; organizer sees the privacy meter before confirming |
| 9. Reveal night | The ring lights up link by link, with a tick as each one verifies |

Copy is warm and short. Write "nobody in this circle can read it", not "even we can't read it". Respect the reduced-motion setting, and never use colour alone for meaning.

## Build order

### Phase 1: core app live (Thu 17 December)

- [ ] Scaffold Amplify Gen 2 (React, Vite, TypeScript) and deploy to Amplify Hosting from `main`
- [ ] Email one-time code sign-in (fall back to email and password after one hour)
- [ ] Circle, Member and Wishlist models
- [ ] Screens 1 to 5: create circle, invite, join, wishlist, lobby
- [ ] Solver module with property tests: always a valid assignment, nobody draws themselves, rules and vetoes respected, no mutual swaps when switched on

### Phase 2: sealed draw, P0 complete (Fri 18 December)

- [ ] KMS key, seal and open functions, Sealed table outside the GraphQL schema
- [ ] DrawCircle Step Functions workflow as an Amplify custom resource
- [ ] Sealed envelope and Santa view, with wishlist reads checked against the sealed pairing
- [ ] Draw animation and progress strip
- [ ] Public pair rules and private vetoes in the UI and solver
- [ ] In-app notices and the "Tell the group" WhatsApp button

### Phase 3: differentiators, P1 (Sat 19 December, code freeze at 9 pm)

- [ ] Ripple Heal workflow, bought lock and privacy meter, with invariant tests: everyone still has exactly one giver and one recipient, and only the chosen people changed
- [ ] Draw receipt: commitments, Merkle root, browser verification
- [ ] Reveal night ring with live ticks
- [ ] Why-not explainer: simple message first, full version only if there's time

### Phase 4: extras, P2 (cut for now, after the deadline if at all)

- [ ] Clue drip and guess your Santa
- [ ] Ship-by reminders
- [ ] Anonymous question relay
- [ ] Gift ideas with Bedrock
- [ ] 30-day data expiry

## Technical notes and fallbacks

| Risk | Fallback |
| --- | --- |
| Email one-time codes need extra setup or hit sending limits | Email and password with a confirmation code |
| Step Functions through an Amplify custom resource takes more than two hours | Run the draw and the heal each in one Lambda with a conditional write so a double tap can't run twice |
| 19 December runs late | Cut in this order: reveal ring animation becomes a plain list, then receipt chaining after a heal, then the why-not message becomes a generic error. Never cut P0 or Ripple Heal |
| Heal hides little in small groups | The meter says so and offers a full redraw |
| Privacy claim overreach | Use the narrow claim from the privacy model |
