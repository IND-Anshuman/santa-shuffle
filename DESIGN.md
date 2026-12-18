---
name: Sealed Santa
description: A Christmas post office counter, where every secret is sealed mail.
colors:
  page: "#fdfcf9"
  paper: "#ffffff"
  cream: "#fbf6ec"
  paper-2: "#f6f4ee"
  paper-3: "#ebe7dc"
  paper-line: "#e4dfd2"
  line-strong: "#cfc8b6"
  ink: "#1b1f35"
  ink-muted: "#5b5f74"
  cranberry: "#b3263e"
  cranberry-deep: "#8e1b30"
  cranberry-tint: "#f6e3e2"
  pine: "#1f5b4a"
  pine-tint: "#e1ece5"
  marigold: "#f2a93b"
  marigold-deep: "#9a5b08"
  marigold-tint: "#fbeccf"
  airmail-blue: "#3a4a8c"
  airmail-tint: "#f3f5fb"
typography:
  display:
    fontFamily: "'Fraunces Variable', 'Fraunces', Georgia, serif"
    fontSize: "2.75rem"
    fontWeight: 560
    lineHeight: 1.02
    letterSpacing: "-0.015em"
    fontVariation: "'SOFT' 100, 'WONK' 1"
  headline:
    fontFamily: "'Fraunces Variable', 'Fraunces', Georgia, serif"
    fontSize: "1.875rem"
    fontWeight: 560
    lineHeight: 1.15
    letterSpacing: "-0.015em"
    fontVariation: "'SOFT' 60, 'WONK' 0"
  title:
    fontFamily: "'Fraunces Variable', 'Fraunces', Georgia, serif"
    fontSize: "1.3125rem"
    fontWeight: 560
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  numeral:
    fontFamily: "'Fraunces Variable', 'Fraunces', Georgia, serif"
    fontSize: "2.75rem"
    fontWeight: 600
    lineHeight: 1
  body:
    fontFamily: "'Inter Variable', 'Inter', system-ui, -apple-system, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "'cv11', 'ss01'"
  body-small:
    fontFamily: "'Inter Variable', 'Inter', system-ui, -apple-system, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Inter Variable', 'Inter', system-ui, -apple-system, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.09em"
rounded:
  stamp: "2px"
  s: "3px"
  base: "6px"
  l: "12px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
components:
  button-primary:
    backgroundColor: "{colors.marigold}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "0 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "#eb9d2a"
  button-primary-disabled:
    backgroundColor: "{colors.paper-3}"
    textColor: "{colors.ink-muted}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    borderColor: "{colors.line-strong}"
    rounded: "{rounded.base}"
    height: "48px"
  button-wax:
    backgroundColor: "{colors.cranberry}"
    textColor: "{colors.paper}"
    rounded: "{rounded.base}"
    height: "48px"
  button-whatsapp:
    backgroundColor: "{colors.pine}"
    textColor: "{colors.paper}"
    rounded: "{rounded.base}"
    height: "48px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    borderColor: "{colors.line-strong}"
    rounded: "{rounded.base}"
    padding: "0 14px"
    height: "48px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    borderColor: "{colors.paper-line}"
    rounded: "{rounded.base}"
    padding: "20px 18px"
  chip:
    textColor: "currentColor"
    borderColor: "currentColor"
    typography: "{typography.label}"
    rounded: "{rounded.stamp}"
    padding: "3px 8px 3px 6px"
  toast:
    backgroundColor: "{colors.pine}"
    textColor: "{colors.paper}"
    rounded: "{rounded.base}"
    padding: "10px 16px"
---

# Design System: Sealed Santa

## Overview

**Creative North Star: "The Christmas Post Office"**

The app is the counter of a small post office in daylight: white stationery, ink, rubber stamps and sealed mail. The ground is a near-white page (#fdfcf9). Things you can hold are white cards drawn with a hairline, like forms on a counter, not floating panels. Secrets are still sealed mail: a cranberry wax seal closes a cream envelope, and only its owner can break it by pressing and holding. People are perforated cream stamps carrying their initials and city. An airmail stripe runs across the top of the screen.

It should look made by hand, not generated. That means hairlines instead of blurry shadows, small corners, status chips that look like rubber stamps, left-aligned type, and no gradients or glows on UI. The only rich, shaded object on screen is the one that matters: the wax seal on the envelope.

Colour is used thoughtfully, not sparingly: the white page leaves room for four colours, and each one has a single job, so a glance tells you what something is.

It is Christmas (user direction, 2026-12-17: "make it christmas themed"), carried by materials rather than clip art: a pine-green top bar with a light snow pattern, a red-white-green ribbon stripe under it and along the top of postcards, a holly sprig as the wordmark, Christmas-red primary buttons, the lobby ring drawn as a wreath with berry clusters between seats, gentle snowfall on the sign-in hero, and a "sleeps till Christmas" count on home. 

**Key Characteristics:**
- Near-white page, white hairline cards, ink text.
- Christmas-red primary button, one per screen, pinned to the bottom.
- Pine top bar with snow, a red-white-green ribbon edge, holly wordmark, wreath ring.
- Each colour has one job: cranberry acts and seals, pine frames and confirms, marigold (gold) marks you and new, airmail blue informs.
- Rubber-stamp status chips: uppercase, bordered in their colour, tilted 1.5°.
- Postal objects as components: perforated stamps, postmarks, wax seals, the airmail edge, postage rate tickets.
- Fraunces for headings and big numerals; Inter for every piece of UI.

## Colors

### Neutral
- **Page** (#fdfcf9): the ground. Reads as white, with just enough warmth that pure-white cards sit on it.
- **Paper** (#ffffff): cards, sheets, inputs, banners, tickets.
- **Cream** (#fbf6ec): stamp paper and the envelope only. Physical mail is cream; the interface is white.
- **Paper 2** (#f6f4ee) and **Paper 3** (#ebe7dc): hover wells, tag fills, empty tracks, off switches.
- **Paper Line** (#e4dfd2): card outlines and list rules. **Line Strong** (#cfc8b6): input, button and ticket borders, the ring's dotted path.
- **Ink** (#1b1f35): text, primary-button labels, focus rings. **Ink Muted** (#5b5f74): secondary text.

### Role colours
- **Christmas Cranberry** (#b3263e): the primary button (white label, cranberry-deep edge, #a01f36 hover), the wax seal, berries, the ribbon stripe, the "Sealed" chip, sealed cards (inset hairline), secret banners and notes, veto marks, errors, failed checks, leaving. Leaving the circle is a white button with a cranberry outline, so it never looks like the main action. Never an unread marker.
- **Christmas Pine** (#1f5b4a): the top bar and sign-in hero (with the snow pattern), wreath needles and holly, the ribbon stripe; and verified, safe, done. Passed checks, verified ring links, done draw steps, the "Reveal night" chip, checked switches, the WhatsApp button, success toasts, and the 2px rule over the Santa fact strip.
- **Gold Marigold** (#f2a93b): you and new. Your stamp's ring, the active draw step, the chosen heal ticket (border plus tinted stub), notified meter tiles, your row on reveal, the unread badge, dot and row wash. **Marigold Deep** (#9a5b08) is its text-legible form on white (drawing and needs-a-fix chips, the organizer badge, warn icons).
- **Airmail Blue** (#3a4a8c): information only: info banners (blue icon, #c9cfe6 border, airmail tint fill).

### Named Rules
**The Wax Rule.** Cranberry is wax: sealed, secret, or a seal broken wrongly. Nothing else.

**The One Red Button Rule.** One cranberry button per screen. Every other action is white, ghost, a quiet link, pine (share) or a cranberry outline (leave).

**The Verified Ink Rule.** Pine means a check passed or a choice is safe.

## Typography

**Display:** Fraunces variable. Headings use `'SOFT' 60, 'WONK' 0`; the sign-in title is 2.75rem with `'SOFT' 100, 'WONK' 1` and tight 1.02 leading, left-aligned. **Body:** Inter variable with `cv11` and `ss01`. Hashes use the system monospace stack.

- **Headline** 1.875rem for screen titles and circle names. **Title** 1.3125rem for card titles.
- **Numeral** 2.75rem Fraunces for the privacy meter; 2.25rem ring count; 1.625rem rate stubs.
- **Body** 0.9375rem / 1.5; **Body Small** 0.8125rem for hints and meta.
- **Label** 0.6875rem, 700, 0.09em, uppercase: rubber-stamp chips, member badges and fact-list terms only. Never as an eyebrow above a heading.

## Layout

One column, max 440px, 16px side padding. Sticky 56px top bar on 96% page white with a hairline below and the airmail edge above. The primary action sits in a fixed bottom bar over a page-colour fade. Spacing is a 4px base: 4, 8, 12, 16, 24, 32, 48. Tap targets 48px, icon buttons 44px. Fact lists (budget, ship-by, reveal) are a ruled strip, ink rule above and hairline below, not a boxed panel.

## Elevation & Depth

Flat with hairlines. Depth comes from 1px lines, not blur.
- **Card** (`0 0 0 1px paper-line, 0 1px 2px rgba(27,31,53,0.04)`): cards, postcards, tile groups.
- **Lift** (`0 0 0 1px line-strong, 0 8px 18px -12px rgba(27,31,53,0.28)`): postcard hover.
- **Sheet**: hairline plus a soft upward shadow over a 32% ink backdrop.
- **Stamp** (SVG drop shadow dy 1, blur 0.8, ink at 0.12) and **Envelope** (dy 10, blur 10, ink at 0.16): the only soft shadows, because they are physical paper.

## Shapes

Small corners: 2px stamps and chips, 3px tags and small fills, 6px cards, buttons, inputs, banners and tickets, 12px sheet tops. No pills except the switch track and the count badge. Postcards and the invite card carry a 4px red-white-green ribbon stripe along the top; postcards also have a 1px dashed inset and a postmark bleeding off the top right. Heal options are rate tickets with a marigold outline and tinted stub when chosen. Lists are separated by solid hairlines.

## Components

- **Buttons:** 48px, 6px corners, weight 600. Primary is cranberry with a white label and a deeper edge. Leave is a cranberry outline on white. Secondary is white with a line-strong border that turns ink on hover. Ghost is a currentColor border. Wax (cranberry) for leaving, pine for WhatsApp. Active presses down 1px; no scale, no glow.
- **Chips:** rubber stamps. A 7% tint of their own colour, 1.5px border in the text colour, uppercase label type, rotated -1.5°. Gathering (ink muted), Drawing (marigold deep), Sealed (cranberry), Needs a fix (marigold deep, dashed), Reveal night (pine).
- **Inputs:** white, 1px line-strong border, 6px corners, 16px text. Focus is an ink border with a 3px ink halo at 10%. Errors use cranberry with an icon and `role="alert"`.
- **Banners:** a faint tint with a full 1px tone border and a tone icon: info (airmail blue), warn (marigold), secret (cranberry), ok (pine). No side stripes.
- **Toasts:** pine with white text, 6px corners, a pale tick.
- **Stamps:** cream perforated paper with a hairline edge, a muted coloured field, initials in Fraunces, city in small caps. State is carried by a ring and its pattern: marigold for you, pine for verified, dashed cranberry for failed, dashed hollow for an empty seat.
- **Ring:** stamps around a wreath (a pale pine band, alternating needles, a holly-and-berry cluster between each seat; faded to 45% on reveal night so links read), the wax seal and count at the centre. On reveal night each link draws pine or dashed cranberry; the verdict sits on a page-white disc with a hairline.
- **Envelope:** cream, the one fully shaded object, with the seal at the flap point, an 800ms hold ring, and an "Open without holding" link beneath.
- **Privacy meter:** Fraunces "N of M", a squared cover badge, and one tile per remaining person, marigold when notified.
- **Draw steps:** four flat 4px bars; done turns pine, the current one fills marigold.

## Do's and Don'ts

### Do:
- **Do** keep one red primary button per screen.
- **Do** keep Christmas in materials (holly, wreath, ribbon, snow on pine) and keep reduced motion stopping the snowfall.
- **Do** give each colour one job and keep it; never pick a colour because a spot looks empty.
- **Do** separate surfaces with hairlines; keep soft shadows for physical mail only.
- **Do** pair every colour signal with an icon, a word or a dash pattern.
- **Do** give every press-and-hold a one-tap alternative.
- **Do** honour reduced motion.
- **Do** keep focus rings 2px ink with a 3px offset.

### Don't:
- **Don't** use gradients, glows, glassmorphism or blurry floating cards on UI.
- **Don't** round things into pills or soft 14px+ blobs.
- **Don't** use cranberry for headings, decoration, unread dots or the primary action.
- **Don't** add side-stripe accents on banners or cards.
- **Don't** add uppercase tracked eyebrows above headings.
- **Don't** use emoji, stock clip art or a spinning name wheel. Every illustration is drawn in this codebase (`src/components/christmas.tsx`).

## Christmas Scene and Motion

Added 2026-12-17 at the user's request ("moving objects, progressive UIs, animations for Christmas, Santa with deer and gifts"). All art is hand-built SVG in `src/components/christmas.tsx`; all motion lives in `src/styles/christmas.css`.

- **Top bar:** night navy (#0f1b38) with a snow pattern; a string of fairy lights (red, gold, green, blue bulbs) hangs below it and twinkles in offset groups.
- **Sky scene** (sign-in hero, home header): night gradient, glowing moon, twinkling stars, falling snow, two snowy hills with pine trees, a cottage with a flickering window and rising chimney smoke. The near hill melts into the page colour.
- **Santa's sleigh:** Santa with his sack of presents, three reindeer with galloping legs and bells, Rudolph's glowing nose in front, and a sparkle trail. It crosses the sky every 15s with a gentle bob.
- **Countdown:** a live days, hours, minutes, seconds count to Christmas morning on home; digits slide in as they change.
- **Gifts:** one wrapped present per member drops in with a spring under the lobby wreath; dashed outlines hold empty seats.
- **Draw:** the sleigh flies over the ring while names are drawn.
- **Bursts:** presents, stars and snowflakes fly out and fall when an envelope opens and when reveal night verifies.
- **Santa hat** on the recipient's stamp, wiggling now and then.
- **Progressive entrances:** cards, list rows, tiles, checks and heal tickets rise 14px into place with an 80ms stagger.
- **Primary shimmer:** a slow light sweep across the red button every 4.5s.
- **Reduced motion:** the sleigh parks mid-sky, snow, smoke and the flyby are hidden, bursts do not fire, and the global rule stops the rest.

## Progressive UI

- **Journey tracker** (`src/components/Journey.tsx`): five stops (Joined, Drawn, Opened, Bought, Reveal) under every circle header. Done stops are solid pine; the next stop has a pulsing cranberry ring; the rail fills with a pine candy stripe. A plain "next step" line sits below it. Home postcards carry a compact five-part bar with "Step N of 5" and the same next step.
- **New circle wizard:** three steps (name, budget, reveal night) with a striped red progress bar, slide transitions in the direction of travel, per-step validation, gift-icon budget quick picks, festive date quick picks (Christmas Eve, Christmas Day, New Year's Eve), and a live preview postcard on the last step.
- **Ship-by bar** on the Santa screen: days left to ship, pine when calm, marigold within 6 days, cranberry within 2, solid pine once bought.
- **Transitions:** each screen's content fades up 14px on arrival; sign-in slides between the email and code steps.

## Screen Sizes

Rules live in `src/styles/responsive.css`, loaded last.

- **Phone (under 700px):** one 440px column, unchanged.
- **Tablet (700px+):** a 560px reading column, edge-to-edge top bar, fairy lights and sky; the sky switches to a 1200-wide scene (more stars and trees, moon and cottage to the right, slower sleigh). Sign-in's card floats over the snow line. The envelope caps at 420px.
- **Desktop (1000px+):** "wide" pages (home, circle, reveal) open to 1120px. Home shows postcards in a grid. The lobby puts the wreath and gifts on the left and actions and members on the right; the drawn screen puts the envelope left and actions right; reveal puts the ring and "your Santa" left and the checks and pairings right. The left column is sticky. Forms (wishlist, rules, new circle, leave, repair) stay in the 560px column.
- The primary action bar stays at the bottom, capped at 480px wide. Every navigation starts at the top of the page.

## Playful Santa

- **Grabbable sleigh.** The sleigh in every night sky can be held and carried; on release it keeps flying the way you were moving it, then settles back to its cruising speed. It leans and faces its heading. Without a mouse or with reduced motion it stays put but can still be moved.
- **Big Santa behind the letter.** When an envelope opens, a large Santa rises from behind it, grips the top corners of the letter and reads it. His body sits behind the envelope drawing and his mittens in front, so the geometry is tied to the envelope's 320 x 380 drawing (`.peek` in christmas.css).
- **Dancing Santa.** A full-body Santa dances and tosses gifts while names are being drawn, and two of him dance (faster) once reveal night verifies.
- **Cursor effects.** Mouse only: a dot and ring, a snowflake trail, and a spotlight and slight tilt on cards.

## Santa illustration and wide screens

- **One Santa style.** `src/components/santas.tsx` draws every Santa (sleigh, hat on the stamp, big Santa behind the letter, dancing Santa) from curved paths with gradient shading, a thin darker outline, scalloped fur and a flowing beard. Gradients live in one hidden `<SantaDefs />` mounted in `App`. New Santa art goes in this file, not as stacked circles and boxes.
- **Cursor in the top layer.** Sheets are native dialogs, which sit above any z-index, so the cursor layer is a popover that is re-shown whenever a dialog opens.
- **Fluid width.** Wide pages use `min(94vw, 1480px)`, the reading column `clamp(560px, 42vw, 760px)`, and from 1440px the root font size grows with the window. Skies, rings and the envelope scale with the width too.
- **Backdrop.** `Backdrop` is a full-width winter scene (sky, hills, far trees) fixed behind every page from 700px. The near pines and village are masked to appear only in the free margins beside the page's column (`.backdrop__sides`), so they never sit behind text.

## Playable snow

- Snow falls from the top of the window and settles on cards, tiles, postcards and buttons (`SnowPlay`, drawn on one canvas above the page). It only catches the pointer when a press lands on a snowball or on settled snow, so buttons, links and scrolling work as usual everywhere else.
- Press settled snow and drag to scoop a ball; rolling it through more snow makes it bigger. Let go gently and it stays. Let go over a corner, or from above about 120px, and it falls to the bottom of the window and breaks.
- **Balance is one rule, used by both the physics and the hint.** Snow is sticky, modelled as friction `MU = 0.5`. A ball stays if `tan(theta) <= MU`, where theta is the angle between straight up and the line from the contact to the ball's centre. On a ball that is about 27 degrees from the top; on a ledge, how far past the corner the centre sits. While you hold a ball near another ball or a ledge, a ring says Steady, Wobbly or Will slip. A stable stack of smaller-on-bigger balls becomes a snowman. The rule and its tests are in `lib/snow.ts` and `tests/snow.test.ts`.
- Honours reduced motion (no snow at all).

- **Ground and snowfall.** The bottom 14px of the window is a snowy ground that collects snow across its full width and is the floor for snowballs. Snow lands slowly (a faint dusting at first, capped per surface) and is drawn lumpy, with a bright crest, a shaded base and powdery specks.

## Consistency rules

- **Content sits on opaque sheets.** Cards, tiles, lists (`.members`) and the new-circle tile all have a solid paper background, so the backdrop never shows through text. Plain headings sit on the empty middle of the backdrop, which has no trees (the far trees are masked to the margins like the near ones).
- **One drawing style for everything.** Pines, the cottage (with its chimney smoke and flickering window), reindeer, sleigh and Santa all use the same shaded, outlined style. The night sky in the hero uses the backdrop's own pines and cottage, not separate simpler ones. Shared gradients are in `SantaDefs`.
- **Sky meets backdrop.** The hero's snow melts into the backdrop (`sky-melt`) instead of ending in a cream strip.
- **Snow rests only on exposed tops**, never on tiles or buttons inside a card, and never below something that already has an object above it (the ground included).

## Layering and sheets (don't break these again)

- Layers, low to high: backdrop (0), page content (1), sticky header (20), action bar (15), snow canvas (30), then the browser's top layer (dialogs, and the cursor layer re-shown above them). The header must stay above content, or scrolling cuts it away.
- Anything inside the envelope stage that must receive a press (the seal's hold button) needs a z-index above the drawing, which is raised so Santa can sit behind it.
- Sheets: bottom sheets on phones (notifications taller), a centred dialog from 700px, and notifications as a full-height drawer from the right.
- Snow lands only where nothing is above, checked per point along each surface, **including the ground**: a stack of cards gives snow to the top one only, and the ground gets none under a card or under the bottom button. It collects only in the open (the sides and gaps).
- Type scales with the window from 1100px (`html` font-size), and Home cards share the heading's left edge.

## Surfaces must stay still under snowballs

- Snowballs and snow sit on a card's **layout** position (`offsetTop` and friends), not where it is drawn this instant, so a hover lift, a press-down or any future transform on a card can't nudge a snowman off it. There is no cursor tilt on cards for the same reason.
- A card that scrolls up under the header, or off screen, stays solid for snowballs; it just stops collecting snow while hidden. (Dropping it used to make snowmen fall and break when you scrolled.)

- Snow lands only where nothing is above, checked per point along each surface, including the ground.
