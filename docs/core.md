# core contract

what the functions need from infra, and what the app gets back. types live in `shared/api.ts`.

## infra

- `amplify/functions/access.ts` lists every setting a function reads and the actions it takes on it. set each one with `addEnvironment` and grant exactly those actions. a test fails if the list and the code drift apart.
- all functions stay in `resourceGroupName: "data"`. both keys and both state machines go in the same stack, or cdk finds a cycle.
- `heal` and `startDraw` start the machines, so they can't be steps in them.
- tables need ttl on `expiresAt`, the amplify ones too.

| table | partition key | sort key |
| --- | --- | --- |
| member | `circleId` | `userId` |
| public rule | `circleId` | `ruleId` |
| veto | `circleId` | `userId` |
| sealed | `circleId` | `giverId` |

keys: grant `kms:Encrypt` and `kms:Decrypt` in the key policy only, with `kms:EncryptionContext:purpose` equal to `pairing` or `veto`. `heal` decrypts as well as `healStep`, because the preview has to read the ring.

### state machines

input is `{ circleId, version }`, and so is the input of every step.

- draw: `validate`, `solveAndSeal`, then `publishReceipt` and `notify` if `$.ok` is true, else `explain`
- heal: `healStep`, `publishReceipt`, `notify`
- every step is safe to run again. retry everything except errors named `Refusal`, which won't change. a passing fault is named `StepFailed`.
- any error that is left goes to `release`, which reopens the draw, finishes a repair that has resealed, or drops one that hasn't. give it the same retry.
- without `DRAW_SM_ARN` or `HEAL_SM_ARN` the same steps run inside `startDraw` or `heal`, which then need the steps' settings and grants too.

## app

every operation answers with json text, so `JSON.parse(data)` gives the type below. a refusal is a code in `errors[0].message`.
send `rules` and `Wishlist.items` through `JSON.stringify` too.

| operation | returns | notes |
| --- | --- | --- |
| `createCircle` | `CreatedCircle` | the invite token is returned once. the organizer still has to join to take part |
| `joinCircle` | `JoinedCircle` | repeat it to change name or city |
| `leaveCircle` | `LeftCircle` | `left` before the draw. `leaving` after it, until the organizer repairs |
| `setRules` | `CircleRules` | takes a list of pairs, or any of `pairs`, `noSwaps`, `healMode`. pairs replace the old set. after the draw `healMode` can still change, the rest is `circle_closed` |
| `setVetoes` | `SavedVetoes` | leave out `vetoedIds` to read your own. an empty list clears. `circle_closed` after the draw |
| `setBought` | `BoughtLock` | send the `version` from `santaView`. `envelope_changed` means open it again first. a repair won't pick a locked giver as a decoy |
| `lobby` | `Lobby` | poll this. `trouble`, `repairing` and `stalled` are for the organizer only |
| `startDraw` | `StartedDraw` | poll `lobby` until the status leaves `drawing`. if `stalled`, call it again |
| `openEnvelope` | `OpenedEnvelope` | |
| `santaView` | `SantaView` | |
| `previewHeal` | `HealMeter` | only for someone whose `leaving` is true. `mode` is optional |
| `confirmHeal` | `StartedHeal` | poll `lobby` until `repairing` is null. if `stalled`, call it again with that id. if they are still in `members` after that, the repair was dropped, so confirm again. `needs_full_redraw` means ask first, then send `mode: "full"` |
| `revealPairings` | `Reveal` | pass it straight to `verifyReveal`, and each pair to `isCommitted` with the last receipt for a tick per link. a row that was tampered with has an empty `recipient`. needs https or localhost |

- wishlists are written straight to the `Wishlist` model. set `owner` to the user's `sub` and `expiresAt` to `expiryOf(revealDate)` from `shared/calendar.ts`, so they go when the circle does.
- poll notices from the `Notice` model and follow `nextToken` until it is null, because a page can come back empty. never offer to share anything after a repair, it would point at the decoys.
- after `no_valid_heal`, rules can be loosened once (drop pairs or turn no-swaps off) and vetoes taken back. then preview again. it stays shut otherwise, or dropping rules one by one would show who the leaver had.
- someone who leaves is dropped from the circle, and their old link stops working.
- in a tiny circle, or when pair rules leave few valid rings, one open envelope can give away others. a failed draw can hint that a veto exists. say so where rules are set.
