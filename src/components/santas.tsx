import { motion, useReducedMotion } from 'motion/react';

/*
 * Every Santa in the app comes from this file, so they all share one look:
 * curved paths (not stacked circles and boxes), soft gradient shading, a thin
 * darker outline, scalloped fur and a flowing beard.
 *
 * Gradients live in one hidden <SantaDefs /> mounted once in App. Inline SVGs
 * in the same page can all reference them by id.
 */

const OUT_RED = '#7d1d1a';
const OUT_FUR = '#c3cede';
const OUT_SKIN = '#c98f72';

/** Hidden, zero-size SVG holding the gradients every Santa uses. */
export function SantaDefs() {
  return (
    <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden focusable={false}>
      <defs>
        <linearGradient id="sa-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ee5144" />
          <stop offset="1" stopColor="#b8251d" />
        </linearGradient>
        <linearGradient id="sa-red-d" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#cf3a2f" />
          <stop offset="1" stopColor="#8c1c17" />
        </linearGradient>
        <linearGradient id="sa-fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe7f3" />
        </linearGradient>
        <linearGradient id="sa-beard" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9e2ef" />
        </linearGradient>
        <radialGradient id="sa-skin" cx="0.4" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#ffe8d3" />
          <stop offset="1" stopColor="#f0b692" />
        </radialGradient>
        <radialGradient id="sa-nose" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffa793" />
          <stop offset="1" stopColor="#df6858" />
        </radialGradient>
        <radialGradient id="sa-blush" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ef6f66" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ef6f66" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sa-iris" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#7a5033" />
          <stop offset="1" stopColor="#3b2417" />
        </radialGradient>
        <linearGradient id="sa-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe48c" />
          <stop offset="1" stopColor="#c98e17" />
        </linearGradient>
        <linearGradient id="sa-belt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b3747" />
          <stop offset="1" stopColor="#15131c" />
        </linearGradient>
        <linearGradient id="sa-boot" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#403b4e" />
          <stop offset="1" stopColor="#14121b" />
        </linearGradient>
        <radialGradient id="sa-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
        {/* reindeer */}
        <linearGradient id="sa-deer" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b57a47" />
          <stop offset="1" stopColor="#7c4b29" />
        </linearGradient>
        <linearGradient id="sa-deer-light" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7ecdd" />
          <stop offset="1" stopColor="#e6d3ba" />
        </linearGradient>
        {/* pines, snow, the village and its lamp (see Scenery) */}
        <linearGradient id="sc-pine1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f7a5f" />
          <stop offset="1" stopColor="#1b5547" />
        </linearGradient>
        <linearGradient id="sc-pine2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a6d62" />
          <stop offset="1" stopColor="#173f45" />
        </linearGradient>
        <linearGradient id="sc-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9e5f3" />
        </linearGradient>
        <radialGradient id="sc-snowball" cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#cfdcee" />
        </radialGradient>
        <radialGradient id="sc-lamp" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe08a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/* ---------- path helpers ---------- */

/** A fluffy, scalloped closed shape (fur cuffs, pom-poms). */
function furBlob(cx: number, cy: number, rx: number, ry: number, lobes: number, amp = 0.16, rot = 0): string {
  const steps = lobes * 10;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const pts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = 1 - amp + amp * Math.abs(Math.cos((lobes * t) / 2));
    const x = Math.cos(t) * rx * r;
    const y = Math.sin(t) * ry * r;
    pts.push(`${(cx + x * cos - y * sin).toFixed(1)} ${(cy + x * sin + y * cos).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/** Soft downward scallops along y from x0 to x1, for the hem of fur. */
export function scallops(x0: number, x1: number, y: number, n: number, depth: number): string {
  const dx = (x1 - x0) / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = x0 + dx * i;
    d += ` Q${(a + dx / 2).toFixed(1)} ${(y + depth * 2).toFixed(1)} ${(a + dx).toFixed(1)} ${y}`;
  }
  return d;
}

/** The hat alone (cone, fur band and pom-pom), around the head origin. */
export function HatArt() {
  return (
    <g>
      <path
        d="M-46 -18 C-50 -54 -28 -88 8 -88 C38 -88 63 -67 73 -35 C77 -23 76 -13 71 -5 C63 -12 55 -17 46 -18 Z"
        fill="url(#sa-red)"
        stroke={OUT_RED}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {/* fold and highlight */}
      <path d="M-30 -58 C-24 -74 -8 -82 8 -82" fill="none" stroke="#ff8a7c" strokeWidth={3} strokeLinecap="round" opacity={0.55} />
      <path d="M30 -70 C48 -58 58 -40 62 -22" fill="none" stroke="#8c1c17" strokeWidth={2.4} strokeLinecap="round" opacity={0.35} />
      {/* fur band */}
      <path
        d={`M-53 -17 C-53 -35 53 -35 53 -17 L53 -12 ${scallops(53, -53, -12, 8, 5)} Z`}
        fill="url(#sa-fur)"
        stroke={OUT_FUR}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path d="M-44 -27 C-20 -32 20 -32 44 -27" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.7} />
      {/* pom-pom */}
      <path d={furBlob(73, -3, 12.5, 12.5, 9, 0.17)} fill="url(#sa-fur)" stroke={OUT_FUR} strokeWidth={1.6} strokeLinejoin="round" />
    </g>
  );
}

/** Santa's head, hat to beard, drawn around the origin (about 110 units wide). */
function SantaFace({ eyes, mouth = 'smile' }: { eyes: 'look' | 'happy'; mouth?: 'smile' | 'open' }) {
  return (
    <g>
      {/* face */}
      <path
        d="M-30 -8 C-35 12 -26 31 0 35 C26 31 35 12 30 -8 C27 -22 -27 -22 -30 -8 Z"
        fill="url(#sa-skin)"
        stroke={OUT_SKIN}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <ellipse cx={-22} cy={13} rx={10} ry={8} fill="url(#sa-blush)" />
      <ellipse cx={22} cy={13} rx={10} ry={8} fill="url(#sa-blush)" />

      {/* eyes */}
      {eyes === 'look' ? (
        [-14, 14].map((x) => (
          <g key={x} transform={`translate(${x} 3)`}>
            <g className="face__eye">
              <path d="M-9 1 C-7 -6 7 -6 9 1 C7 7 -7 7 -9 1 Z" fill="#fff" stroke="#b89a84" strokeWidth={0.9} />
              <g className="face__pupil">
                <circle cx={0} cy={1} r={4.3} fill="url(#sa-iris)" />
                <circle cx={0} cy={1} r={2.2} fill="#140c08" />
                <circle cx={-1.5} cy={-0.5} r={1.3} fill="#fff" />
              </g>
              <path d="M-9.5 1 C-7 -6.5 7 -6.5 9.5 1" fill="none" stroke="#4a2c1d" strokeWidth={2} strokeLinecap="round" />
            </g>
          </g>
        ))
      ) : (
        <>
          <path d="M-22 5 C-18 -4 -10 -4 -6 5" fill="none" stroke="#3a2216" strokeWidth={3} strokeLinecap="round" />
          <path d="M6 5 C10 -4 18 -4 22 5" fill="none" stroke="#3a2216" strokeWidth={3} strokeLinecap="round" />
        </>
      )}
      {/* bushy brows */}
      <path
        d="M-24 -3 C-21 -11 -9 -12 -4 -5 C-11 -6 -18 -5 -24 -3 Z"
        fill="url(#sa-fur)"
        stroke={OUT_FUR}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <path
        d="M24 -3 C21 -11 9 -12 4 -5 C11 -6 18 -5 24 -3 Z"
        fill="url(#sa-fur)"
        stroke={OUT_FUR}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />

      {/* beard, with locks */}
      <path
        d="M-33 -2 C-47 18 -46 46 -30 62 C-20 72 -9 78 0 87 C9 78 20 72 30 62 C46 46 47 18 33 -2 C31 10 20 21 0 22 C-20 21 -31 10 -33 -2 Z"
        fill="url(#sa-beard)"
        stroke={OUT_FUR}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <g fill="none" stroke="#cbd5e4" strokeWidth={1.6} strokeLinecap="round">
        <path d="M-26 28 C-31 44 -24 58 -12 68" />
        <path d="M26 28 C31 44 24 58 12 68" />
        <path d="M-12 36 C-16 52 -10 66 -3 76" />
        <path d="M12 36 C16 52 10 66 3 76" />
        <path d="M0 44 C-2 56 0 68 0 78" />
      </g>

      {/* mouth, then moustache over its top edge */}
      {mouth === 'open' ? (
        <>
          <path d="M-7 24 C-5 36 5 36 7 24 Z" fill="#8f2a26" />
          <path d="M-3.5 31 C-1.5 28.5 1.5 28.5 3.5 31 C1.5 34 -1.5 34 -3.5 31 Z" fill="#e8776c" />
        </>
      ) : (
        <path d="M-7 24 C-4 30 4 30 7 24" fill="none" stroke="#8f2a26" strokeWidth={2.4} strokeLinecap="round" />
      )}
      <path
        d="M0 12 C-7 6 -24 6 -31 14 C-38 22 -30 32 -21 27 C-14 23 -7 22 0 23 C7 22 14 23 21 27 C30 32 38 22 31 14 C24 6 7 6 0 12 Z"
        fill="url(#sa-beard)"
        stroke={OUT_FUR}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <path d="M-20 15 C-14 12 -8 13 -3 16 M20 15 C14 12 8 13 3 16" fill="none" stroke="#cbd5e4" strokeWidth={1.3} strokeLinecap="round" />

      {/* nose */}
      <path d="M0 3 C-8 3 -10 13 -4 16 C-1 18 1 18 4 16 C10 13 8 3 0 3 Z" fill="url(#sa-nose)" stroke="#c4584a" strokeWidth={0.9} />
      <ellipse cx={-2.6} cy={7} rx={2.4} ry={1.4} transform="rotate(-30 -2.6 7)" fill="#fff" opacity={0.65} />

      <HatArt />
    </g>
  );
}

/** A mitten, palm centered on the origin, thumb on the left. */
function Mitten() {
  return (
    <g>
      <path
        d="M0 -16 C10 -16 17 -8 17 3 C17 15 9 22 -1 22 C-11 22 -16 15 -16 4 C-16 -7 -10 -16 0 -16 Z"
        fill="url(#sa-fur)"
        stroke={OUT_FUR}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path
        d="M-13 -2 C-24 -5 -27 7 -20 12 C-15 15 -10 11 -10 6 Z"
        fill="url(#sa-fur)"
        stroke={OUT_FUR}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path d="M-4 -11 C4 -13 10 -9 12 -3" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.8} />
    </g>
  );
}

/** A wrapped present drawn with paths, used for the dancing Santa's tosses. */
export function GiftArt({ box, ribbon }: { box: string; ribbon: string }) {
  return (
    <g>
      <path d="M2 12 L2 34 C2 37 4 39 7 39 L33 39 C36 39 38 37 38 34 L38 12 Z" fill={box} stroke="rgba(0,0,0,.18)" strokeWidth={1.2} />
      <path d="M0 8 C0 5 2 4 4 4 L36 4 C38 4 40 5 40 8 L40 13 L0 13 Z" fill={box} stroke="rgba(0,0,0,.18)" strokeWidth={1.2} />
      <path d="M2 12 L38 12 L38 17 L2 17 Z" fill="#000" opacity={0.07} />
      <path d="M17 4 L23 4 L23 39 L17 39 Z" fill={ribbon} />
      <path d="M20 4 C10 -7 2 -1 9 4 Z M20 4 C30 -7 38 -1 31 4 Z" fill={ribbon} stroke="rgba(0,0,0,.18)" strokeWidth={0.8} />
      <path d="M17 4 C18 1 22 1 23 4 Z" fill={ribbon} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Santa in the sleigh                                                 */
/* ------------------------------------------------------------------ */

/** The small Santa riding the sleigh (about 24 units wide, seated at the origin of the sleigh art). */
export function SleighSanta() {
  return (
    <g>
      {/* coat and fur front */}
      <path
        d="M27 6 C25 -6 29 -15 37 -16 C46 -17 51 -8 50 6 Z"
        fill="url(#sa-red)"
        stroke={OUT_RED}
        strokeWidth={1}
        strokeLinejoin="round"
      />
      <path d="M36 -15 C38 -8 36 -2 38 6" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.9} />
      <path d="M27.5 -1 C34 1.5 44 1.5 50 -1 L50 3 C44 5 34 5 27.5 3 Z" fill="url(#sa-belt)" />
      <rect x={35} y={-1.8} width={5} height={5.4} rx={1.2} fill="url(#sa-gold)" />
      {/* reins arm and mitten */}
      <path d="M43 -9 C48 -8 53 -6 56 -3" fill="none" stroke={OUT_RED} strokeWidth={6.4} strokeLinecap="round" />
      <path d="M43 -9 C48 -8 53 -6 56 -3" fill="none" stroke="url(#sa-red-d)" strokeWidth={4.8} strokeLinecap="round" />
      <path d={furBlob(57, -2.6, 3.6, 3.6, 6, 0.15)} fill="url(#sa-fur)" stroke={OUT_FUR} strokeWidth={0.6} />
      {/* head */}
      <g transform="translate(39 -22) scale(0.2)">
        <SantaFace eyes="look" />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Big Santa behind the envelope                                       */
/* ------------------------------------------------------------------ */

const PEEK_BOX = { left: '-14%', right: '-14%', top: '-24%', bottom: '5.3%' } as const;

/** A four-point sparkle, drawn around the origin. */
function Spark({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  const s = size;
  return (
    <path
      className="peek__spark"
      style={{ animationDelay: `${delay}ms` }}
      transform={`translate(${x} ${y})`}
      d={`M0 ${-s} C${s * 0.14} ${-s * 0.14} ${s * 0.14} ${-s * 0.14} ${s} 0 C${s * 0.14} ${s * 0.14} ${s * 0.14} ${s * 0.14} 0 ${s} C${-s * 0.14} ${s * 0.14} ${-s * 0.14} ${s * 0.14} ${-s} 0 C${-s * 0.14} ${-s * 0.14} ${-s * 0.14} ${-s * 0.14} 0 ${-s} Z`}
      fill="#ffe9a8"
      stroke="#e8b84a"
      strokeWidth={0.8}
    />
  );
}

/** A mitten gripping the top edge of the letter; the thumb points inward. */
function GrippingMitten() {
  return (
    <g>
      {/* sleeve cuff, then the mitten with four finger folds over the paper's edge */}
      <path d={furBlob(0, 20, 27, 11, 9, 0.16)} fill="url(#sa-fur)" stroke={OUT_FUR} strokeWidth={1.4} strokeLinejoin="round" />
      <path
        d="M-19 14 C-21 -2 -15 -14 -3 -16 C9 -18 20 -9 21 4 C22 15 14 22 2 22 C-9 22 -17 21 -19 14 Z"
        fill="url(#sa-fur)"
        stroke={OUT_FUR}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path d="M-9 -12 C-9 -3 -9 2 -10 8 M0 -15 C0 -5 0 1 -1 8 M9 -13 C9 -4 9 2 8 8" fill="none" stroke="#c3cede" strokeWidth={1.4} strokeLinecap="round" />
      <path
        d="M17 4 C27 2 32 12 26 17 C22 20 18 16 18 12 Z"
        fill="url(#sa-fur)"
        stroke={OUT_FUR}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </g>
  );
}

/**
 * A big Santa who rises from behind an opened envelope. He stands with his
 * shoulders and fur collar showing above the letter, his beard over his chest,
 * and his mittens gripping the letter's top corners as he reads it. Two layers:
 * the body is behind the envelope drawing, the mittens in front of it so he
 * really holds the paper.
 * Geometry is tied to the envelope's 320 x 380 drawing: the letter's top edge is
 * at y=134 in this 400 x 440 box (see .peek in christmas.css and Envelope.tsx).
 */
export function PeekingSanta({ rise = true }: { rise?: boolean }) {
  const reduce = useReducedMotion();
  const animate = rise && !reduce;
  const motionProps = {
    initial: animate ? { y: 250 } : false,
    animate: { y: 0 },
    transition: { type: 'spring' as const, stiffness: 80, damping: 12, delay: 0.55 },
  };
  return (
    <>
      <motion.div className="peek peek--back" style={PEEK_BOX} {...motionProps} aria-hidden>
        <svg viewBox="0 0 400 440" preserveAspectRatio="xMidYMax meet">
          {/* a soft warm glow that fades to nothing well inside the box, so it never shows an edge */}
          <circle cx={200} cy={150} r={112} fill="url(#sa-glow)" />

          {/* body: rounded shoulders, tucked behind the envelope below */}
          <path
            d="M50 440 L50 236 C50 174 84 134 144 118 C170 111 230 111 256 118 C316 134 350 174 350 236 L350 440 Z"
            fill="url(#sa-red)"
            stroke={OUT_RED}
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          <path d="M60 232 C60 180 90 144 140 128" fill="none" stroke="#ff9488" strokeWidth={4} strokeLinecap="round" opacity={0.45} />
          <path d="M340 232 C340 186 316 150 276 132 C330 150 346 196 346 236 Z" fill="#7a1814" opacity={0.18} />
          {/* a wide, soft fur collar */}
          <path d={furBlob(200, 124, 64, 14, 13, 0.14)} fill="url(#sa-fur)" stroke={OUT_FUR} strokeWidth={1.6} strokeLinejoin="round" />
          {/* upper arms coming down to the hands */}
          <path d="M70 150 C58 178 64 206 86 224 L112 196 C100 184 98 168 108 146 Z" fill="url(#sa-red-d)" stroke={OUT_RED} strokeWidth={2} strokeLinejoin="round" />
          <path d="M330 150 C342 178 336 206 314 224 L288 196 C300 184 302 168 292 146 Z" fill="url(#sa-red-d)" stroke={OUT_RED} strokeWidth={2} strokeLinejoin="round" />

          <g transform="translate(200 80) scale(0.9)">
            <g className="peek__head">
              <SantaFace eyes="look" />
            </g>
          </g>

          <Spark x={62} y={86} size={9} delay={0} />
          <Spark x={338} y={64} size={11} delay={700} />
          <Spark x={104} y={24} size={7} delay={1300} />
          <Spark x={304} y={28} size={7} delay={400} />
          <Spark x={352} y={122} size={6} delay={1000} />
        </svg>
      </motion.div>
      <motion.div className="peek peek--front" style={PEEK_BOX} {...motionProps} aria-hidden>
        <svg viewBox="0 0 400 440" preserveAspectRatio="xMidYMax meet">
          <g transform="translate(94 128) rotate(-8)">
            <GrippingMitten />
          </g>
          <g transform="translate(306 128) rotate(8) scale(-1 1)">
            <GrippingMitten />
          </g>
        </svg>
      </motion.div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Dancing Santa                                                       */
/* ------------------------------------------------------------------ */

function Arm() {
  return (
    <g>
      <path
        d="M70 102 C54 100 42 114 41 134 L42 150 C42 158 48 162 55 162 C62 162 66 158 66 150 L68 132 C70 120 74 110 70 102 Z"
        fill="url(#sa-red-d)"
        stroke={OUT_RED}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path d="M50 118 C46 130 46 142 48 152" fill="none" stroke="#e95a4d" strokeWidth={2.4} strokeLinecap="round" opacity={0.45} />
      <path d={furBlob(54, 157, 14, 8, 8, 0.18)} fill="url(#sa-fur)" stroke={OUT_FUR} strokeWidth={1.4} strokeLinejoin="round" />
      <g transform="translate(55 172) scale(0.78) rotate(8)">
        <Mitten />
      </g>
    </g>
  );
}

function Leg() {
  return (
    <g>
      <path
        d="M69 190 C67 204 67 214 69 224 L95 224 C97 214 99 204 97 190 Z"
        fill="url(#sa-red-d)"
        stroke={OUT_RED}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d="M65 220 C65 213 72 211 80 211 L98 211 L98 234 C98 241 92 245 84 245 L66 245 C58 245 55 238 60 232 C63 228 65 225 65 220 Z"
        fill="url(#sa-boot)"
        stroke="#0b0a10"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <path d="M62 241 L98 241" stroke="#0b0a10" strokeWidth={3} strokeLinecap="round" />
      <path d="M72 222 C72 230 74 236 78 240" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.18} />
      <path d={furBlob(82, 215, 18, 7, 9, 0.17)} fill="url(#sa-fur)" stroke={OUT_FUR} strokeWidth={1.4} strokeLinejoin="round" />
    </g>
  );
}

/** A full-body Santa who dances and tosses gifts. `excited` dances faster. */
export function DancingSanta({
  excited = false,
  flip = false,
  size = 150,
  delay = 0,
}: {
  excited?: boolean;
  flip?: boolean;
  size?: number;
  delay?: number;
}) {
  return (
    <div
      className={`dancer${excited ? ' dancer--fast' : ''}`}
      style={{ width: size, ['--dance-delay' as string]: `${-delay}ms` }}
      aria-hidden
    >
      <svg viewBox="0 -22 200 280" style={{ transform: flip ? 'scaleX(-1)' : undefined }}>
        <ellipse className="dancer__shadow" cx={100} cy={248} rx={46} ry={7} fill="#0c1631" opacity={0.26} />
        <g className="dancer__gift dancer__gift--a" transform="translate(6 132)">
          <g transform="scale(0.8)">
            <GiftArt box="#2f7a5f" ribbon="#f2c14e" />
          </g>
        </g>
        <g className="dancer__gift dancer__gift--b" transform="translate(160 124)">
          <g transform="scale(0.7)">
            <GiftArt box="#3f6fc0" ribbon="#fff" />
          </g>
        </g>

        <g className="dancer__body">
          <g className="dancer__leg dancer__leg--l">
            <Leg />
          </g>
          <g className="dancer__leg dancer__leg--r">
            <g transform="translate(200 0) scale(-1 1)">
              <Leg />
            </g>
          </g>

          {/* coat */}
          <path
            d="M62 104 C55 114 49 136 49 158 C49 176 53 190 59 197 L141 197 C147 190 151 176 151 158 C151 136 145 114 138 104 C128 95 72 95 62 104 Z"
            fill="url(#sa-red)"
            stroke={OUT_RED}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          <path d="M118 100 C138 112 150 138 151 160 C151 178 147 190 141 197 L122 197 C132 170 132 130 118 100 Z" fill="#7a1814" opacity={0.2} />
          <path d="M60 118 C54 136 52 156 56 178" fill="none" stroke="#ff8d80" strokeWidth={3} strokeLinecap="round" opacity={0.4} />
          {/* fur front and hem */}
          <path
            d="M91 100 L109 100 C113 120 105 132 109 152 C113 172 105 184 109 198 L91 198 C95 184 87 172 91 152 C95 132 87 120 91 100 Z"
            fill="url(#sa-fur)"
            stroke={OUT_FUR}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          <path
            d={`M50 190 C70 186 130 186 150 190 L152 196 ${scallops(152, 48, 196, 11, 4)} Z`}
            fill="url(#sa-fur)"
            stroke={OUT_FUR}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          {/* belt */}
          <path d="M51 146 C80 153 120 153 149 146 L149 163 C120 170 80 170 51 163 Z" fill="url(#sa-belt)" stroke="#0b0a10" strokeWidth={1} />
          <path
            d="M88 145 C88 143 90 142 92 142 L108 142 C110 142 112 143 112 145 L112 166 C112 168 110 169 108 169 L92 169 C90 169 88 168 88 166 Z"
            fill="url(#sa-gold)"
            stroke="#a8740f"
            strokeWidth={1.4}
          />
          <path d="M93 148 L107 148 L107 163 L93 163 Z" fill="#15131c" />
          {/* collar */}
          <path d={furBlob(100, 102, 28, 9, 9, 0.18)} fill="url(#sa-fur)" stroke={OUT_FUR} strokeWidth={1.4} />

          <g className="dancer__arm dancer__arm--l">
            <Arm />
          </g>
          <g className="dancer__arm dancer__arm--r">
            <g transform="translate(200 0) scale(-1 1)">
              <Arm />
            </g>
          </g>

          <g transform="translate(100 64) scale(0.9)">
            <g className="dancer__head">
              <SantaFace eyes="happy" mouth="open" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
