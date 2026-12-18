import { GiftArt, scallops } from './santas';

/*
 * The pieces of the winter backdrop: pines, a snowman, a lamp, a cottage and a
 * pile of presents. `Backdrop` (below) puts them together behind the page.
 */

export function Pine({ x, y, h, w, tone = 1 }: { x: number; y: number; h: number; w: number; tone?: 1 | 2 }) {
  const tiers = [0, 1, 2, 3];
  const tierH = h * 0.34;
  const step = h * 0.2;
  const trunk = h * 0.08;
  return (
    <g>
      <path d={`M${x - w * 0.045} ${y} L${x - w * 0.035} ${y - trunk - 4} L${x + w * 0.035} ${y - trunk - 4} L${x + w * 0.045} ${y} Z`} fill="#5a3a2b" />
      {tiers.map((i) => {
        const by = y - trunk - i * step;
        const ty = by - tierH;
        const hw = (w / 2) * (1 - i * 0.2);
        const f = 0.58;
        const tier =
          `M${x} ${ty} C${x + hw * 0.2} ${ty + tierH * 0.35} ${x + hw * 0.75} ${by - tierH * 0.12} ${x + hw} ${by} ` +
          `Q${x} ${by + tierH * 0.12} ${x - hw} ${by} C${x - hw * 0.75} ${by - tierH * 0.12} ${x - hw * 0.2} ${ty + tierH * 0.35} ${x} ${ty} Z`;
        const sy = ty + tierH * f;
        const snow =
          `M${x} ${ty} C${x + hw * 0.2 * f} ${ty + tierH * 0.35 * f} ${x + hw * 0.75 * f} ${sy - tierH * 0.12 * f} ${x + hw * f} ${sy}` +
          scallops(x + hw * f, x - hw * f, sy, 4, 4) +
          ` C${x - hw * 0.75 * f} ${sy - tierH * 0.12 * f} ${x - hw * 0.2 * f} ${ty + tierH * 0.35 * f} ${x} ${ty} Z`;
        return (
          <g key={i}>
            <path d={tier} fill={`url(#sc-pine${tone})`} stroke="#123d36" strokeWidth={1.4} strokeLinejoin="round" />
            <path d={snow} fill="url(#sc-snow)" stroke="#c4d3e6" strokeWidth={1} strokeLinejoin="round" />
          </g>
        );
      })}
    </g>
  );
}

export function Snowman({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={2} rx={46} ry={8} fill="#9db6d6" opacity={0.45} />
      <circle cx={0} cy={-34} r={36} fill="url(#sc-snowball)" stroke="#c4d3e6" strokeWidth={1.4} />
      <circle cx={0} cy={-88} r={27} fill="url(#sc-snowball)" stroke="#c4d3e6" strokeWidth={1.4} />
      <circle cx={0} cy={-132} r={20} fill="url(#sc-snowball)" stroke="#c4d3e6" strokeWidth={1.4} />
      {/* arms */}
      <path d="M-24 -92 C-44 -104 -54 -108 -66 -122 M-50 -106 L-58 -98" fill="none" stroke="#5a3a2b" strokeWidth={3.4} strokeLinecap="round" />
      <path d="M24 -92 C44 -100 56 -96 68 -108 M52 -99 L60 -90" fill="none" stroke="#5a3a2b" strokeWidth={3.4} strokeLinecap="round" />
      {/* scarf */}
      <path d="M-19 -116 C-8 -108 8 -108 19 -116 L21 -108 C8 -100 -8 -100 -21 -108 Z" fill="#c8372d" stroke="#7d1d1a" strokeWidth={1.2} strokeLinejoin="round" />
      <path d="M9 -108 C14 -100 14 -90 12 -84 L21 -86 C23 -94 22 -102 20 -108 Z" fill="#c8372d" stroke="#7d1d1a" strokeWidth={1.2} strokeLinejoin="round" />
      {/* face */}
      <path d="M2 -134 C12 -133 22 -131 30 -128 C22 -126 12 -125 2 -126 Z" fill="#f08a3c" stroke="#b9591a" strokeWidth={1} strokeLinejoin="round" />
      <circle cx={-8} cy={-140} r={2.4} fill="#222" />
      <circle cx={7} cy={-141} r={2.4} fill="#222" />
      <path d="M-9 -120 C-4 -116 4 -116 9 -120" fill="none" stroke="#222" strokeWidth={2} strokeLinecap="round" />
      {/* hat */}
      <path d="M-22 -146 C-20 -150 20 -150 22 -146 C20 -143 -20 -143 -22 -146 Z" fill="#26232e" />
      <path d="M-13 -148 C-13 -170 -11 -176 0 -176 C11 -176 13 -170 13 -148 Z" fill="#26232e" />
      <path d="M-13 -153 L13 -153 L13 -149 L-13 -149 Z" fill="#c8372d" />
      {/* buttons */}
      {[-48, -34, -20].map((by) => (
        <circle key={by} cx={0} cy={by} r={2.6} fill="#3a3646" />
      ))}
    </g>
  );
}

function Lamp({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx={0} cy={-150} r={70} fill="url(#sc-lamp)" />
      <path d="M-4 0 C-3 -50 -3 -100 -2.5 -138 L2.5 -138 C3 -100 3 -50 4 0 Z" fill="#2c2a38" />
      <path d="M-10 0 L10 0 L7 -8 L-7 -8 Z" fill="#2c2a38" />
      <path d="M-11 -138 L11 -138 L8 -150 L-8 -150 Z" fill="#2c2a38" />
      <path d="M-8 -150 C-12 -162 -9 -176 0 -178 C9 -176 12 -162 8 -150 Z" fill="#ffe6a0" stroke="#c9961f" strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M-5 -156 C-6 -164 -4 -170 -1 -172" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
      <path d="M-9 -178 C-4 -186 4 -186 9 -178 Z" fill="#2c2a38" />
    </g>
  );
}

export function Cottage({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={4} cy={2} rx={92} ry={9} fill="#9db6d6" opacity={0.4} />
      <path d="M-70 0 L-70 -78 L70 -78 L70 0 Z" fill="#a85a3f" stroke="#6b3324" strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M-70 -50 L70 -50 M-70 -26 L70 -26" stroke="#8d4630" strokeWidth={1.2} opacity={0.7} />
      <path d="M-84 -74 L0 -140 L84 -74 C60 -70 -60 -70 -84 -74 Z" fill="url(#sc-snow)" stroke="#c4d3e6" strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M-84 -74 C-50 -66 50 -66 84 -74" fill="none" stroke="#6b3324" strokeWidth={5} strokeLinecap="round" />
      <path d="M32 -118 L32 -146 L52 -146 L52 -104 Z" fill="#8d4630" stroke="#6b3324" strokeWidth={1.4} strokeLinejoin="round" />
      <g className="smoke">
        <circle cx={42} cy={-158} r={7} fill="#eef3fa" />
        <circle cx={47} cy={-174} r={9} fill="#eef3fa" />
        <circle cx={40} cy={-193} r={11} fill="#eef3fa" />
      </g>
      <path d="M30 -146 C32 -152 52 -152 54 -146 Z" fill="url(#sc-snow)" stroke="#c4d3e6" strokeWidth={1} />
      <rect className="window" x={-50} y={-62} width={34} height={30} rx={3} fill="#ffd27a" stroke="#6b3324" strokeWidth={2} />
      <circle cx={-33} cy={-47} r={34} fill="url(#sc-lamp)" />
      <path d="M-33 -62 L-33 -32 M-50 -47 L-16 -47" stroke="#6b3324" strokeWidth={1.8} />
      <path d="M14 0 L14 -52 C14 -64 42 -64 42 -52 L42 0 Z" fill="#6b3324" stroke="#44210f" strokeWidth={1.4} strokeLinejoin="round" />
      <circle cx={36} cy={-28} r={2.4} fill="#ffd27a" />
    </g>
  );
}

function Gifts({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={20} cy={2} rx={72} ry={8} fill="#9db6d6" opacity={0.45} />
      <g transform="translate(-30 -64) scale(1.9)">
        <GiftArt box="#c8372d" ribbon="#ffe29a" />
      </g>
      <g transform="translate(40 -44) scale(1.3)">
        <GiftArt box="#2f7a5f" ribbon="#fff" />
      </g>
      <g transform="translate(-52 -34) scale(1.05)">
        <GiftArt box="#3f6fc0" ribbon="#f2c14e" />
      </g>
    </g>
  );
}

/** A row of small, pale trees along a ridge, far away. */
function FarTrees({ y, from, to, step, h, seed }: { y: number; from: number; to: number; step: number; h: number; seed: number }) {
  const trees = [];
  for (let x = from, i = 0; x < to; x += step, i++) {
    const k = Math.abs(Math.sin(i * 12.9898 + seed)) ;
    trees.push(<Pine key={i} x={x + k * 18} y={y + (k - 0.5) * 8} h={h * (0.7 + k * 0.6)} w={h * 0.42 * (0.7 + k * 0.6)} tone={2} />);
  }
  return <g opacity={0.3}>{trees}</g>;
}

/** A soft cloud. */
function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={0.75}>
      <path
        d="M0 30 C-6 14 12 4 26 10 C32 -6 58 -8 66 8 C82 0 100 14 92 30 C98 40 84 48 72 44 L16 44 C2 48 -10 40 0 30 Z"
        fill="#ffffff"
      />
    </g>
  );
}

/**
 * The whole page's backdrop: a pale winter sky with hills, far trees, and a
 * village at each side. It is full-bleed and sits behind everything. The near
 * trees and village are masked to fade in only where there is free room beside
 * the page's column (see .backdrop in christmas.css), so they never sit behind text.
 */
export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden>
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e3eefa" />
            <stop offset="0.6" stopColor="#f2f6fc" />
            <stop offset="1" stopColor="#fbf8f0" />
          </linearGradient>
          <linearGradient id="sc-hill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6f9fd" />
            <stop offset="1" stopColor="#c9d9ec" />
          </linearGradient>
          <linearGradient id="sc-hill-d" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e6eef8" />
            <stop offset="1" stopColor="#c0d2e8" />
          </linearGradient>
          <linearGradient id="sc-hill-f" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#dbe6f4" />
            <stop offset="1" stopColor="#bccfe6" />
          </linearGradient>
        </defs>

        <rect width={1600} height={900} fill="url(#sc-sky)" />

        {/* distant ridge and its trees */}
        <path d="M0 640 C220 590 420 650 640 620 C860 590 1060 650 1280 616 C1420 596 1520 612 1600 624 L1600 900 L0 900 Z" fill="url(#sc-hill-f)" />
        <path d="M0 700 C260 660 500 716 760 690 C1020 664 1260 718 1600 680 L1600 900 L0 900 Z" fill="url(#sc-hill-d)" />

        {/* near trees and village: only where there is room beside the page */}
        <g className="backdrop__sides">
          <Cloud x={60} y={120} s={1.5} />
          <Cloud x={1340} y={150} s={1.7} />
          <FarTrees y={640} from={0} to={1600} step={46} h={74} seed={1.7} />
          <FarTrees y={706} from={20} to={1600} step={62} h={96} seed={4.2} />
          <Pine x={70} y={850} h={560} w={220} />
          <Pine x={190} y={842} h={380} w={150} tone={2} />
          <Snowman x={300} y={852} />
          <Lamp x={392} y={848} />

          <Pine x={1530} y={850} h={540} w={216} />
          <Pine x={1432} y={842} h={360} w={146} tone={2} />
          <Cottage x={1296} y={848} />
          <Gifts x={1172} y={866} />
        </g>

        <path d="M0 826 C260 790 520 836 800 812 C1080 790 1340 838 1600 804 L1600 900 L0 900 Z" fill="url(#sc-hill)" stroke="#fff" strokeWidth={2} />
      </svg>
    </div>
  );
}
