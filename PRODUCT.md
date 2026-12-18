# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary for now: judges at the 20 December event, walking through a demo on a phone or a projected phone-size screen. They need to understand the three differentiators (sealed draw, Ripple Heal, verifiable receipt) in a couple of minutes, and every screen has to read clearly at a glance.

Underneath that, the real users: a friends group spread across different cities, almost all on phones, coordinating in a WhatsApp group. One of them is the organizer, who is also a normal member and must not get a special view of the pairings.

## Product Purpose

Sealed Santa runs a Secret Santa draw where nobody can peek at the pairings, the draw can be verified on reveal night, and a late dropout re-routes about three people instead of everyone. Success for the event: a judge sees a full circle go from invite to sealed envelope to a dropout heal to a verified reveal, without confusion.

## Positioning

Not a plain random-name picker. Three mechanisms a typical draw app cannot honestly claim:

1. Sealed envelopes: each pairing is encrypted per giver; only that person opens theirs, the organizer included.
2. Ripple Heal: a dropout changes about three people's assignments with decoys, shown with a privacy meter ("3 of 9 notified, 1-in-3 cover").
3. Draw receipt: commitments published at draw time, verified in every browser on reveal night.

Plus private vetoes (up to two per person) with a why-not explainer that never exposes them.

## Operating Context

- Phones first, 390 px wide; often opened from a WhatsApp link.
- Notifications are in-app and WhatsApp share only. No email except the sign-in code.
- Reveal night is a shared moment: people may be together or on a call watching the ring verify.

## Capabilities and Constraints

- P0: create circle (name, budget range, currency, reveal date), join by link with email code plus name and city, private wishlist and never-buy list, public pair rules, up to two private vetoes, the draw, sealed envelope, Santa view (recipient, city, wishlist, budget, ship-by date).
- P1: Ripple Heal with privacy meter and "I've bought it" lock, draw receipt verified in the browser, why-not explainer (simple message first), reveal night ring.
- P2 is cut for the deadline (clues, reminders, question relay, AI gift ideas, data expiry).
- Deadline: finished on 19 December 2026.
- Frontend is built against mock data first; the Amplify backend gets wired in later.
- Max 40 members per circle; minimum 3 to draw.

Terminology: circle, organizer, member, envelope, Santa (the giver), recipient, pair rule, veto, Ripple Heal, privacy meter, receipt, reveal night.

## Brand Commitments

- Name: Sealed Santa.
- Direction set in plan.md (binding): "midnight post office". Night #14182B, Paper #FBF6EC, Cranberry #B3263E (wax seal, everything secret), Pine #1F5B4A, Marigold #F2A93B (warm accent). Fraunces for headings, Inter for text.
- Voice: warm and lightly playful, short lines. Say "nobody in this circle can read it", never "even we can't read it" (the honest privacy claim in plan.md).

## Evidence on Hand

No real users, testimonials or photos. Mock circles and names are demo data and must look like plausible friends, not fake endorsements.

## Product Principles

1. Secrecy is visible: anything private looks sealed, and the UI says who can and cannot see it.
2. Never overclaim privacy; use the narrow claim from plan.md.
3. One clear action per screen.
4. The proof is the show: verification and heal maths are part of the experience, not hidden.

## Accessibility & Inclusion

Respect reduced motion. Never use colour alone for meaning (pine and cranberry are close for some colour-blind people). Press-and-hold interactions need a plain button alternative.
