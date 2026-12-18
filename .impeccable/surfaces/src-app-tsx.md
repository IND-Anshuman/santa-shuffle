---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# Surface brief: Sealed Santa app (all screens)

Scope: the whole phone-first app UI, routes /, /new, /c/:id/invite, /join/:id, /c/:id/me, /c/:id (lobby, draw, envelope, failed), /c/:id/santa, /c/:id/leave, /c/:id/heal, /c/:id/reveal. Mock data only.
Mode: Operate, with two Experience moments (breaking the envelope seal, reveal night ring).
Audience: event judges first (20 December demo), on a phone or projected phone frame.
Job: show invite, sealed draw, dropout heal and verified reveal in about two minutes without confusion.
Proof: privacy meter numbers, receipt verification ticks, sealed envelope only openable by its owner.
Constraints: palette and fonts pinned by plan.md; reduced motion; never colour alone; 390 px first.

## Direction contract

THESIS: A Secret Santa that behaves like a night post office: every secret is a sealed piece of mail with a wax seal, every person is a stamp with their city's postmark. It refuses the category default of confetti, red-and-green Christmas clip art and a random name spinner.

OWN-WORLD: Christmas post office (user, 2026-12-17: "make it christmas themed"): pine top bar with snow, red-white-green ribbon edge, holly wordmark, wreath ring, red primary buttons, snowfall on sign-in, sleeps-till-Christmas count; on a white post office counter (user redirect, 2026-12-17: white theme, must not look AI-generated). Near-white page (#FDFCF9), white hairline cards, ink (#1B1F35) text; colour used thoughtfully (user, 2026-12-17: "use the colors but thoughtfully"), one job each: marigold primary button, you and new; pine verified and done; cranberry sealed or secret; airmail blue information; small 2-6px corners; no gradients, glows or blurry floating cards. Cranberry wax (#B3263E) only on sealed or secret things; pine (#1F5B4A) for verified and safe; marigold (#F2A93B) for you and notified. Status chips are rubber stamps. Members are cream perforated stamps with initials and city; the envelope and wax seal are the only shaded objects. Airmail edge under the top. Fraunces for headings, Inter for UI.

STORY: The organizer opens a circle, shares one WhatsApp link, watches stamps land in the ring, presses Draw, and each member breaks their own seal to find who they buy for. A dropout is repaired with a visible privacy meter, and on reveal night the ring lights up link by link as each browser verifies the receipt.

FIRST VIEWPORT: On the circle screen, the ring of member stamps fills the top half of a 390 px screen with the wax seal at its centre; the circle name in Fraunces above it; one marigold primary action pinned to the bottom of the viewport. On the envelope screen, the envelope and its seal fill the viewport with the hold-to-open ring around the seal.

FORM: Pinned by the brief, no roll. seed: none (pinned) plan.md post office direction, recoloured to a white counter at the user's request ("make the website white theme based and it should not look ai generated"). and the first-surface experiences in the plan.md screen table: "Watches friends arrive as avatars drop into an empty ring", "name cards riffle onto the ring with a progress strip", "Presses and holds to break the wax seal on their own phone", "The ring lights up link by link, with a tick as each one verifies". (plan.md, Look and feel)

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Signature interaction: press-and-hold to break the wax seal; reveal ring links lighting as real SHA-256 checks pass.
Open decisions: none for the mock build.
