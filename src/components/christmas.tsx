import { motion, useReducedMotion } from "motion/react";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

/* ------------------------------------------------------------------ */
/* Reindeer, sleigh and Santa. Drawn facing right, flying.             */
/* ------------------------------------------------------------------ */

function Reindeer({
  x,
  y,
  lead = false,
  delay = 0,
}: {
  x: number;
  y: number;
  lead?: boolean;
  delay?: number;
}) {
  const legs = [
    { x: -11, cls: "leg leg--back" },
    { x: -7, cls: "leg leg--back leg--far" },
    { x: 9, cls: "leg leg--front" },
    { x: 13, cls: "leg leg--front leg--far" },
  ];
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="deer" style={{ animationDelay: `${delay}ms` }}>
        {legs.map((l) => (
          <g key={l.x} transform={`translate(${l.x} 4)`}>
            <path
              className={l.cls}
              style={{ animationDelay: `${delay}ms` }}
              d="M0 0 L2 7 L0 13"
              fill="none"
              stroke={l.cls.includes("far") ? "#5a3822" : "#6e4529"}
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}
        <ellipse cx={-17} cy={-4} rx={3} ry={2.4} fill="#f3e6d6" />
        <ellipse cx={0} cy={0} rx={16} ry={8} fill="#8b5a36" />
        <ellipse
          cx={1}
          cy={3.5}
          rx={11}
          ry={3.2}
          fill="#b98458"
          opacity={0.7}
        />
        <path
          d="M9 -3 Q 14 -9 16 -13"
          stroke="#8b5a36"
          strokeWidth={7}
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx={19} cy={-14} rx={6.5} ry={4.4} fill="#8b5a36" />
        <ellipse cx={24} cy={-12.6} rx={3.4} ry={2.6} fill="#a06a42" />
        <ellipse
          cx={15.5}
          cy={-18}
          rx={2.6}
          ry={1.3}
          transform="rotate(-30 15.5 -18)"
          fill="#6e4529"
        />
        <path
          d="M17 -17 L14 -25 M15.2 -21.5 L11 -22.5 M14 -25 L12 -28 M14 -25 L17 -28 M20 -17.5 L21 -25 M21 -25 L19 -28 M21 -25 L24 -27"
          stroke="#d8b27a"
          strokeWidth={1.7}
          strokeLinecap="round"
          fill="none"
        />
        <circle cx={19.6} cy={-15.4} r={1} fill="#1b1f35" />
        {lead ? (
          <>
            <circle
              className="rudolph-glow"
              cx={27}
              cy={-13}
              r={5}
              fill="#ff4d5e"
              opacity={0.35}
            />
            <circle cx={27} cy={-13} r={2.3} fill="#e0263b" />
          </>
        ) : (
          <circle cx={27} cy={-13} r={1.5} fill="#3b2418" />
        )}
        {/* harness and bells */}
        <path
          d="M-4 -7.5 Q -2 0 -4 7.5"
          stroke="#b3263e"
          strokeWidth={3}
          fill="none"
        />
        <circle
          cx={-3.4}
          cy={7.6}
          r={1.8}
          fill="#f2c14e"
          stroke="#b07f19"
          strokeWidth={0.6}
        />
        <path
          d="M8 -6 Q 12 -2 14 -8"
          stroke="#b3263e"
          strokeWidth={2}
          fill="none"
        />
      </g>
    </g>
  );
}

function SleighAndSanta() {
  return (
    <g>
      {/* gift sack and parcels */}
      <ellipse cx={12} cy={-6} rx={12} ry={12} fill="#7a4a2b" />
      <path
        d="M8 -16 Q 12 -20 16 -16"
        stroke="#5a3520"
        strokeWidth={2}
        fill="none"
      />
      <rect
        x={-1}
        y={-24}
        width={10}
        height={9}
        rx={1}
        fill="#2f7a5f"
        transform="rotate(-12 4 -20)"
      />
      <rect
        x={3.2}
        y={-24}
        width={1.6}
        height={9}
        fill="#f2c14e"
        transform="rotate(-12 4 -20)"
      />
      <rect
        x={12}
        y={-28}
        width={9}
        height={11}
        rx={1}
        fill="#3f6fc0"
        transform="rotate(8 16 -22)"
      />
      <rect
        x={15.6}
        y={-28}
        width={1.6}
        height={11}
        fill="#ffffff"
        transform="rotate(8 16 -22)"
      />

      {/* Santa */}
      <ellipse cx={36} cy={-6} rx={10} ry={11} fill="#d23a3a" />
      <rect x={26.5} y={-4} width={19} height={3} fill="#1b1f35" />
      <rect x={34} y={-4.6} width={4} height={4.2} rx={0.6} fill="#f2c14e" />
      <circle cx={40} cy={-21} r={6.2} fill="#f4c9a5" />
      <path
        d="M33.5 -20 Q 34 -11 40 -9 Q 46.5 -11 46.5 -19 Q 43 -15 40 -16 Q 37 -15 33.5 -20 Z"
        fill="#ffffff"
      />
      <circle cx={42.2} cy={-22.2} r={0.9} fill="#1b1f35" />
      <circle cx={44.4} cy={-20} r={1.4} fill="#e98f86" />
      <path d="M33 -24 L46 -24 Q 42 -36 30 -35 Z" fill="#d23a3a" />
      <rect x={32} y={-26} width={15} height={3.6} rx={1.8} fill="#ffffff" />
      <circle cx={29.5} cy={-35} r={2.8} fill="#ffffff" />
      <path
        d="M42 -8 L53 -4"
        stroke="#d23a3a"
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <circle cx={54} cy={-3.6} r={2.6} fill="#1b1f35" />

      {/* sleigh */}
      <path
        d="M-2 22 Q 2 29 12 29 H 58 Q 68 29 70 19"
        stroke="#e2b04a"
        strokeWidth={2.6}
        fill="none"
        strokeLinecap="round"
      />
      <path d="M10 20 V 29 M50 20 V 29" stroke="#e2b04a" strokeWidth={2} />
      <path
        d="M-2 0 H 52 Q 62 0 64 -8 L 67 -8 Q 68 20 52 21 H 6 Q -4 21 -4 10 Z"
        fill="#c0273f"
      />
      <path
        d="M-2 0 H 52 Q 62 0 64 -8"
        stroke="#f2c14e"
        strokeWidth={1.8}
        fill="none"
      />
      <path
        d="M2 14 Q 26 18 54 13"
        stroke="#9e1f34"
        strokeWidth={1.4}
        fill="none"
      />
      <path
        d="M-4 6 Q -12 2 -8 -6 Q -3 -11 2 -4"
        stroke="#c0273f"
        strokeWidth={4.5}
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Santa's sleigh with three reindeer, Rudolph in front. About 240 by 70 units. */
export function Sleigh({ className = "" }: { className?: string }) {
  return (
    <g className={className}>
      {/* reins */}
      <path
        d="M54 -4 Q 80 6 100 -2 M54 -4 Q 110 8 146 -5 M54 -4 Q 140 10 192 -8"
        stroke="#5a3822"
        strokeWidth={0.9}
        fill="none"
      />
      <Reindeer x={190} y={-8} lead delay={0} />
      <Reindeer x={145} y={-4} delay={140} />
      <Reindeer x={100} y={-1} delay={280} />
      <SleighAndSanta />
      {/* sparkle trail */}
      <g className="trail">
        {[-14, -30, -48, -68].map((tx, i) => (
          <circle
            key={tx}
            cx={tx}
            cy={18 + i * 3}
            r={2.2 - i * 0.4}
            fill="#fff3c4"
            style={{ animationDelay: `${i * 120}ms` }}
          />
        ))}
      </g>
    </g>
  );
}

/** A standalone sleigh that flies across its container, used over the draw ring. */
export function SleighFlyby({ className = "" }: { className?: string }) {
  return (
    <svg className={`flyby ${className}`} viewBox="-40 -50 300 100" aria-hidden>
      <g className="flyby__path">
        <g className="flyby__bob">
          <Sleigh />
        </g>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Night sky scene                                                     */
/* ------------------------------------------------------------------ */

const STARS = [
  [18, 22, 1.2],
  [54, 60, 0.9],
  [92, 16, 1.4],
  [128, 44, 1],
  [166, 12, 1.1],
  [204, 58, 0.8],
  [236, 26, 1.3],
  [270, 70, 0.9],
  [298, 14, 1],
  [356, 92, 1.1],
  [376, 30, 0.9],
  [30, 96, 0.8],
  [112, 88, 1],
  [190, 98, 0.9],
  [252, 104, 1.2],
  [148, 120, 0.7],
  [70, 128, 1],
  [318, 118, 0.8],
];

function Tree({
  x,
  y,
  s = 1,
  tone = "#1f5b4a",
}: {
  x: number;
  y: number;
  s?: number;
  tone?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-1.5} y={-2} width={3} height={6} fill="#5a3520" />
      <path
        d="M0 -40 L12 -22 L6 -22 L16 -8 L8 -8 L18 4 L-18 4 L-8 -8 L-16 -8 L-6 -22 L-12 -22 Z"
        fill={tone}
      />
      <path
        d="M0 -40 L5 -32 L0 -30 L-5 -32 Z M-6 -22 L0 -18 L6 -22 Z"
        fill="#ffffff"
        opacity={0.85}
      />
    </g>
  );
}

function subscribeWide(cb: () => void) {
  const mq = window.matchMedia("(min-width: 700px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getWide = () => window.matchMedia("(min-width: 700px)").matches;

/** A repeatable scatter of stars for the wide scene (seeded, so it never jumps). */
function wideStars(W: number): number[][] {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 80 }, () => [
    rnd() * W,
    rnd() * 150,
    0.7 + rnd() * 0.8,
  ]);
}

/**
 * A night sky with moon, twinkling stars, falling snow, snowy hills, trees,
 * a cottage with a lit window and chimney smoke, and Santa flying over.
 * Phones get a 390-wide scene; larger screens get a 1200-wide one.
 */
export function SkyScene({
  height = 260,
  children,
  className = "",
}: {
  height?: number;
  children?: ReactNode;
  className?: string;
}) {
  const wide = useSyncExternalStore(subscribeWide, getWide, () => false);
  const W = wide ? 1200 : 390;
  const H = 260;
  const stars = useMemo(() => (wide ? wideStars(1200) : STARS), [wide]);
  const moonX = wide ? 900 : 330;
  const cottageX = wide ? 800 : 292;
  const farTrees: [number, number][] = wide
    ? [
        [70, 0.55],
        [92, 0.7],
        [330, 0.6],
        [560, 0.5],
        [660, 0.62],
        [1000, 0.5],
        [1110, 0.6],
        [1150, 0.5],
      ]
    : [
        [40, 0.55],
        [58, 0.7],
        [250, 0.6],
        [360, 0.5],
      ];
  const nearTrees: [number, number, string?][] = wide
    ? [
        [40, 0.95],
        [112, 0.7, "#2f7a5f"],
        [460, 0.8, "#2f7a5f"],
        [482, 0.6],
        [1020, 0.9],
        [1080, 0.7, "#2f7a5f"],
        [1150, 0.95],
      ]
    : [
        [20, 0.95],
        [196, 0.8, "#2f7a5f"],
        [214, 0.6],
      ];
  return (
    <div className={`sky ${className}`} style={{ height }}>
      <svg
        className="sky__art"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMax slice"
        style={{ ["--sky-w" as string]: W }}
        aria-hidden
      >
        <defs>
          <linearGradient id="sky-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0c1631" />
            <stop offset="70%" stopColor="#1c3461" />
            <stop offset="100%" stopColor="#2c4a7c" />
          </linearGradient>
          <radialGradient id="moon-glow">
            <stop offset="0%" stopColor="#fff6d8" stopOpacity={0.55} />
            <stop offset="100%" stopColor="#fff6d8" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="window-glow">
            <stop offset="0%" stopColor="#ffd27a" stopOpacity={0.8} />
            <stop offset="100%" stopColor="#ffd27a" stopOpacity={0} />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill="url(#sky-grad)" />
        <circle cx={moonX} cy={52} r={52} fill="url(#moon-glow)" />
        <circle cx={moonX} cy={52} r={21} fill="#fdf3d0" />
        <circle cx={moonX - 7} cy={46} r={4} fill="#efe2b6" />
        <circle cx={moonX + 6} cy={60} r={2.6} fill="#efe2b6" />
        {stars.map(([x, y, r], i) => (
          <circle
            key={i}
            className="star"
            cx={x}
            cy={y}
            r={r}
            fill="#fff"
            style={{ animationDelay: `${(i * 377) % 2400}ms` }}
          />
        ))}

        <g className="sky__sleigh">
          <g className="sky__sleigh-bob">
            <g transform="scale(0.5)">
              <Sleigh />
            </g>
          </g>
        </g>

        <path
          d={`M0 ${H - 62} Q ${W * 0.23} ${H - 96} ${W * 0.49} ${H - 70} T ${W} ${H - 80} V ${H} H 0 Z`}
          fill="#c9d8ea"
        />
        {farTrees.map(([x, sc], i) => (
          <Tree
            key={`f${i}`}
            x={x}
            y={H - 74 - (i % 2) * 3}
            s={sc}
            tone="#2a5a63"
          />
        ))}

        <g transform={`translate(${cottageX} ${H - 58})`}>
          <circle cx={6} cy={-8} r={26} fill="url(#window-glow)" />
          <rect x={18} y={-40} width={7} height={14} fill="#6b3a2e" />
          <g className="smoke">
            <circle cx={21.5} cy={-46} r={3.5} fill="#e9eef6" />
            <circle cx={24} cy={-54} r={4.5} fill="#e9eef6" />
            <circle cx={20} cy={-63} r={5.5} fill="#e9eef6" />
          </g>
          <rect x={-16} y={-22} width={40} height={24} fill="#8c4a35" />
          <path d="M-22 -20 L4 -42 L30 -20 Z" fill="#ffffff" />
          <path
            d="M-22 -20 L4 -42 L30 -20"
            stroke="#dfe8f3"
            strokeWidth={2}
            fill="none"
          />
          <rect
            className="window"
            x={-9}
            y={-15}
            width={10}
            height={9}
            fill="#ffd27a"
          />
          <path
            d="M-4 -15 V -6 M-9 -10.5 H 1"
            stroke="#8c4a35"
            strokeWidth={1.2}
          />
          <rect x={8} y={-12} width={9} height={14} fill="#5a2e22" />
          <circle cx={15} cy={-5} r={0.9} fill="#f2c14e" />
          <circle
            cx={12.5}
            cy={-16}
            r={3.4}
            fill="none"
            stroke="#2f7a5f"
            strokeWidth={1.8}
          />
          <circle cx={12.5} cy={-12.8} r={1} fill="#c8304a" />
        </g>

        <path
          d={`M0 ${H - 34} Q ${W * 0.28} ${H - 64} ${W * 0.59} ${H - 40} T ${W} ${H - 44} V ${H} H 0 Z`}
          fill="#eef3f9"
        />
        {nearTrees.map(([x, sc, tone], i) => (
          <Tree
            key={`n${i}`}
            x={x}
            y={H - 38 - (i % 3) * 3}
            s={sc}
            tone={tone}
          />
        ))}
        <path
          d={`M0 ${H - 14} Q ${W * 0.41} ${H - 34} ${W} ${H - 12} V ${H} H 0 Z`}
          fill="var(--page)"
        />
      </svg>
      <div className="snow snow--sky" aria-hidden />
      <div className="sky__content">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fairy lights                                                        */
/* ------------------------------------------------------------------ */

const BULBS = ["#ff4d5e", "#ffd166", "#3fd18b", "#5aa9ff"];

/** A string of twinkling fairy lights, hung along the bottom of the top bar.
 * Drawn at a fixed size and repeated, so bulbs stay small on wide screens. */
export function FairyLights() {
  const n = 22;
  const step = 440 / n;
  const wire = Array.from({ length: n + 1 }, (_, i) =>
    i === 0 ? 'M 0 3' : `Q ${i * step - step / 2} 9 ${i * step} 3`,
  ).join(' ');
  const strand = (key: number) => (
    <svg key={key} className="lights__strand" width={440} height={22} viewBox="0 0 440 22">
      <path d={wire} fill="none" stroke="#1b2a20" strokeWidth={1.4} />
      {Array.from({ length: n }, (_, i) => {
        const x = i * step + step / 2;
        const c = BULBS[i % BULBS.length];
        return (
          <g key={i} transform={`translate(${x} 7) rotate(${i % 2 ? 8 : -8})`}>
            <rect x={-1.8} y={-1} width={3.6} height={3} rx={0.6} fill="#2b3a2f" />
            <ellipse
              className="bulb"
              cx={0}
              cy={6.5}
              rx={3.2}
              ry={4.6}
              fill={c}
              style={{ color: c, animationDelay: `${(i % 4) * 350 + (i % 3) * 120}ms` }}
            />
          </g>
        );
      })}
    </svg>
  );
  return (
    <div className="lights" aria-hidden>
      {Array.from({ length: 7 }, (_, k) => strand(k))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gifts                                                               */
/* ------------------------------------------------------------------ */

const WRAPS: [string, string][] = [
  ["#c0273f", "#f2c14e"],
  ["#1f5b4a", "#ffffff"],
  ["#3f6fc0", "#f7f1e3"],
  ["#f2a93b", "#b3263e"],
  ["#ffffff", "#c0273f"],
  ["#5a3d6b", "#f2c14e"],
];

export function giftWrap(i: number) {
  return WRAPS[((i % WRAPS.length) + WRAPS.length) % WRAPS.length];
}

/** A wrapped present with a ribbon and bow. */
export function Gift({
  size = 32,
  wrap = 0,
  className = "",
}: {
  size?: number;
  wrap?: number;
  className?: string;
}) {
  const [box, ribbon] = giftWrap(wrap);
  const stroke = box === "#ffffff" ? "#e1dccf" : "rgba(0,0,0,0.12)";
  return (
    <svg
      className={`gift ${className}`}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden
    >
      <rect
        x={6}
        y={16}
        width={28}
        height={22}
        rx={2}
        fill={box}
        stroke={stroke}
      />
      <rect
        x={4}
        y={11}
        width={32}
        height={7}
        rx={1.5}
        fill={box}
        stroke={stroke}
      />
      <rect x={4} y={16} width={32} height={2} fill="rgba(0,0,0,0.08)" />
      <rect x={17.5} y={11} width={5} height={27} fill={ribbon} />
      <path
        d="M20 11 C 12 2 6 8 12 11 Z M20 11 C 28 2 34 8 28 11 Z"
        fill={ribbon}
        stroke="rgba(0,0,0,0.12)"
        strokeWidth={0.6}
      />
      <circle cx={20} cy={11} r={2.4} fill={ribbon} />
    </svg>
  );
}

/** One present per person, dropping in one by one under the wreath. */
export function GiftPile({
  ids,
  ghosts = 0,
}: {
  ids: string[];
  ghosts?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="gift-pile" aria-hidden>
      {ids.map((id, i) => {
        let h = 0;
        for (let k = 0; k < id.length; k++)
          h = (h * 31 + id.charCodeAt(k)) >>> 0;
        return (
          <motion.span
            key={id}
            className="gift-pile__item"
            initial={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, y: -60, rotate: (h % 30) - 15 }
            }
            animate={{ opacity: 1, y: 0, rotate: (h % 14) - 7 }}
            transition={
              reduce
                ? { duration: 0.01 }
                : {
                    type: "spring",
                    stiffness: 380,
                    damping: 14,
                    delay: 0.25 + i * 0.12,
                  }
            }
          >
            <Gift size={i % 3 === 1 ? 30 : 36} wrap={h} />
          </motion.span>
        );
      })}
      {Array.from({ length: ghosts }, (_, i) => (
        <span key={`g${i}`} className="gift-pile__ghost" />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Burst of presents, stars and snowflakes                             */
/* ------------------------------------------------------------------ */

function Star({
  size = 16,
  color = "#f2c14e",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="-10 -10 20 20" aria-hidden>
      <path
        d="M0 -9 L2.6 -2.8 L9 -2.8 L3.8 1.2 L5.6 8 L0 4 L-5.6 8 L-3.8 1.2 L-9 -2.8 L-2.6 -2.8 Z"
        fill={color}
      />
    </svg>
  );
}

function Flake({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-10 -10 20 20" aria-hidden>
      <g stroke="#9cc3e6" strokeWidth={1.6} strokeLinecap="round">
        {[0, 60, 120].map((r) => (
          <g key={r} transform={`rotate(${r})`}>
            <path
              d="M0 -9 V 9 M-3 -6 L0 -3.5 L3 -6 M-3 6 L0 3.5 L3 6"
              fill="none"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Fires once: presents, stars and snowflakes fly out and fall. */
export function GiftBurst({ count = 16 }: { count?: number }) {
  const reduce = useReducedMotion();
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1);
        const d = 90 + ((i * 37) % 70);
        return {
          i,
          kind: i % 3,
          x: Math.cos(a) * d,
          y: Math.sin(a) * d * 0.7 - 50,
          r: ((i * 53) % 220) - 110,
          delay: (i % 5) * 0.03,
        };
      }),
    [count],
  );
  if (reduce) return null;
  return (
    <div className="burst" aria-hidden>
      {bits.map((b) => (
        <motion.span
          key={b.i}
          className="burst__bit"
          initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
          animate={{
            x: b.x,
            y: [0, b.y, b.y + 140],
            scale: 1,
            opacity: [1, 1, 0],
            rotate: b.r,
          }}
          transition={{
            duration: 1.6,
            delay: b.delay,
            ease: [0.2, 0.7, 0.4, 1],
            times: [0, 0.45, 1],
          }}
        >
          {b.kind === 0 ? (
            <Gift size={26} wrap={b.i} />
          ) : b.kind === 1 ? (
            <Star size={18} />
          ) : (
            <Flake size={18} />
          )}
        </motion.span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Santa hat, for the recipient's stamp                                */
/* ------------------------------------------------------------------ */

export function SantaHat({
  size = 48,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={`santa-hat ${className}`}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden
    >
      <path
        d="M8 34 Q 14 8 34 8 Q 42 10 44 22 Q 38 16 32 18 Q 36 26 38 34 Z"
        fill="#d23a3a"
      />
      <path
        d="M8 34 Q 14 8 34 8"
        stroke="#a82a2a"
        strokeWidth={1}
        fill="none"
      />
      <rect
        x={4}
        y={31}
        width={38}
        height={9}
        rx={4.5}
        fill="#ffffff"
        stroke="#e3e3e3"
      />
      <circle cx={44} cy={23} r={4.6} fill="#ffffff" stroke="#e3e3e3" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Live countdown to Christmas morning                                 */
/* ------------------------------------------------------------------ */

function remaining(now: number) {
  const d = new Date(now);
  const target = new Date(d.getFullYear(), 11, 25).getTime();
  const ms = target - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    mins: Math.floor((s % 3600) / 60),
    secs: s % 60,
  };
}

function Digits({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const text = String(value).padStart(2, "0");
  return (
    <span className="countdown__digits num">
      <motion.span
        key={text}
        initial={reduce ? false : { y: "-60%", opacity: 0 }}
        animate={{ y: "0%", opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      >
        {text}
      </motion.span>
    </span>
  );
}

export function ChristmasCountdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const r = remaining(now);
  if (!r) return <p className="countdown__merry">Merry Christmas!</p>;
  const cells: [number, string][] = [
    [r.days, r.days === 1 ? "day" : "days"],
    [r.hours, "hrs"],
    [r.mins, "min"],
    [r.secs, "sec"],
  ];
  return (
    <div
      className="countdown"
      role="timer"
      aria-label={`${r.days} days and ${r.hours} hours until Christmas`}
    >
      {cells.map(([v, l]) => (
        <span key={l} className="countdown__cell">
          <Digits value={v} />
          <span className="countdown__label">{l}</span>
        </span>
      ))}
    </div>
  );
}
