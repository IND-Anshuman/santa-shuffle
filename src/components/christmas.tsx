import { motion, useReducedMotion } from "motion/react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { HatArt, SleighSanta } from "./santas";
import { Cottage, Pine } from "./Scenery";
import { markTipSeen } from "../lib/tips";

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
  const OUT = "#4d2d19";
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="deer" style={{ animationDelay: `${delay}ms` }}>
        {/* legs: the far pair is darker, each ends in a hoof */}
        {legs.map((l) => (
          <g key={l.x} transform={`translate(${l.x} 4)`}>
            <path
              className={l.cls}
              style={{ animationDelay: `${delay}ms` }}
              d="M0 0 C1 3 2 5 1.6 7.5 L0 13"
              fill="none"
              stroke={l.cls.includes("far") ? "#6a4128" : "#8a5733"}
              strokeWidth={2.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}
        {/* tail */}
        <path d="M-15 -3 C-20 -6 -21 0 -17 2 C-16 0 -15 -1 -15 -3 Z" fill="url(#sa-deer-light)" stroke={OUT} strokeWidth={0.5} />
        {/* body */}
        <path
          d="M-15.5 -1 C-16 -9 -6 -11.5 3 -10.5 C12 -10 16.5 -5.5 16.5 0 C16.5 7 8 9.5 0 9.5 C-9 9.5 -15 6.5 -15.5 -1 Z"
          fill="url(#sa-deer)"
          stroke={OUT}
          strokeWidth={0.7}
          strokeLinejoin="round"
        />
        <path d="M-9 5.5 C-3 8 6 8 12 4.5 C8 9 -4 9.5 -9 5.5 Z" fill="url(#sa-deer-light)" opacity={0.75} />
        <path d="M-10 -7 C-4 -9.5 4 -9.5 10 -7" fill="none" stroke="#d29a62" strokeWidth={1.1} strokeLinecap="round" opacity={0.7} />
        {/* neck and head */}
        <path
          d="M8 -6 C12.5 -9.5 14.5 -13 15.5 -17.5 L22.5 -15.5 C21.5 -10 17.5 -4 13 0 Z"
          fill="url(#sa-deer)"
          stroke={OUT}
          strokeWidth={0.6}
          strokeLinejoin="round"
        />
        <path
          d="M15 -17.5 C15 -22 22 -23.5 26.5 -19.5 C29.5 -17 29.5 -12.5 26.5 -11.2 C22 -9.8 15.5 -12.5 15 -17.5 Z"
          fill="url(#sa-deer)"
          stroke={OUT}
          strokeWidth={0.6}
          strokeLinejoin="round"
        />
        <path d="M22 -12.5 C25 -13.5 28.5 -14.5 29.2 -13 C29.5 -11.5 25.5 -10 22.5 -10.6 Z" fill="url(#sa-deer-light)" />
        {/* ear */}
        <path d="M17 -20 C13 -23 11.5 -26 14.5 -26 C17 -25 18.5 -22.5 18.5 -20.5 Z" fill="url(#sa-deer)" stroke={OUT} strokeWidth={0.5} strokeLinejoin="round" />
        {/* antlers, branching */}
        <path
          d="M18 -22 C17 -26 15 -29 12.5 -31 M16.2 -26.5 C13.5 -26.6 11.5 -26 10 -24.5 M17.5 -22 C19 -27 19.5 -30 18.5 -33 M18.7 -28 C21 -29.5 22.5 -29.5 24 -28.5 M21 -22 C23 -26 24.5 -28 27 -29.5"
          fill="none"
          stroke="#e3bf86"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18 -22 C17 -26 15 -29 12.5 -31 M17.5 -22 C19 -27 19.5 -30 18.5 -33"
          fill="none"
          stroke="#a8864d"
          strokeWidth={0.5}
          strokeLinecap="round"
          opacity={0.7}
        />
        {/* eye and nose */}
        <circle cx={21.2} cy={-17} r={1.15} fill="#1b1f35" />
        <circle cx={21.6} cy={-17.4} r={0.4} fill="#fff" />
        {lead ? (
          <>
            <circle className="rudolph-glow" cx={29} cy={-13.4} r={5.4} fill="#ff4d5e" opacity={0.4} />
            <circle cx={29} cy={-13.4} r={2.5} fill="#e0263b" stroke="#a31428" strokeWidth={0.4} />
            <circle cx={28.3} cy={-14.1} r={0.8} fill="#ff9aa6" />
          </>
        ) : (
          <circle cx={29} cy={-13.4} r={1.5} fill="#2e1a10" />
        )}
        {/* harness and bells */}
        <path d="M-4 -9 C-2 -3 -2 3 -4 8.5" stroke="#b3263e" strokeWidth={3.1} fill="none" strokeLinecap="round" />
        <path d="M8.5 -6.5 C12 -3 14 -4 14.5 -8.5" stroke="#b3263e" strokeWidth={2} fill="none" strokeLinecap="round" />
        <circle cx={-3.6} cy={8.8} r={1.9} fill="url(#sa-gold)" stroke="#a8740f" strokeWidth={0.5} />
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

      <SleighSanta />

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
        fill="url(#sa-red)"
        stroke="#7d1d1a"
        strokeWidth={1}
        strokeLinejoin="round"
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
/* A sleigh you can grab                                               */
/* ------------------------------------------------------------------ */

const CRUISE = 55; // sky units per second
const FASTEST = 320;

/**
 * Santa crosses the sky on his own. Press and hold him to carry him anywhere;
 * let go and he flies on in the direction you were moving him, then settles
 * back to his usual speed. Position lives in the DOM, not React state, so the
 * flight never re-renders anything.
 */
function FlyingSleigh() {
  const root = useRef<SVGGElement>(null);
  const hit = useRef<SVGRectElement>(null);

  useEffect(() => {
    const el = root.current;
    const target = hit.current;
    const svg = el?.ownerSVGElement;
    if (!el || !target || !svg) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const s = {
      x: 0, y: 0, vx: CRUISE, vy: -10,
      face: 1, angle: 0,
      held: false, pid: -1,
      gx: 0, gy: 0, // where the grab point is, relative to the sleigh
      tx: 0, ty: 0, // where the pointer wants the sleigh
      dirx: 1, diry: 0, // last direction of travel while held
      trail: [] as { x: number; y: number; t: number }[],
    };

    /** The part of the scene you can actually see, in scene units. */
    const view = () => {
      const m = svg.getScreenCTM();
      const r = svg.getBoundingClientRect();
      if (!m) return { l: 0, t: 0, r: r.width, b: r.height };
      const inv = m.inverse();
      const a = new DOMPoint(r.left, r.top).matrixTransform(inv);
      const b = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
      return { l: a.x, t: a.y, r: b.x, b: b.y };
    };
    const toScene = (cx: number, cy: number) => {
      const m = svg.getScreenCTM();
      const p = new DOMPoint(cx, cy);
      return m ? p.matrixTransform(m.inverse()) : p;
    };

    /** Start a fresh pass: in from the left, climbing toward the upper right. */
    const spawn = (visible = false) => {
      const v = view();
      const w = v.r - v.l;
      const h = v.b - v.t;
      s.x = visible ? v.l + w * 0.18 : v.l - 100;
      s.y = v.t + h * (visible ? 0.4 : 0.46);
      const dx = v.r + 100 - s.x;
      const dy = v.t + h * 0.14 - s.y;
      const d = Math.hypot(dx, dy) || 1;
      s.vx = (dx / d) * CRUISE;
      s.vy = (dy / d) * CRUISE;
      s.dirx = dx / d;
      s.diry = dy / d;
    };

    const paint = () => {
      const deg = (s.angle * 180) / Math.PI;
      el.setAttribute(
        "transform",
        `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${(s.face > 0 ? deg : -deg).toFixed(1)}) scale(${s.face} 1)`,
      );
    };

    spawn(true);
    if (calm) {
      const v = view();
      s.x = v.l + (v.r - v.l) * 0.62;
      s.y = v.t + (v.b - v.t) * 0.3;
    }
    paint();

    const down = (e: PointerEvent) => {
      if (s.held) return;
      e.preventDefault();
      markTipSeen("sleigh");
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointer */
      }
      const p = toScene(e.clientX, e.clientY);
      s.held = true;
      s.pid = e.pointerId;
      s.gx = s.x - p.x;
      s.gy = s.y - p.y;
      s.tx = s.x;
      s.ty = s.y;
      s.trail = [{ x: s.x, y: s.y, t: e.timeStamp }];
      el.classList.add("is-held");
      // Listen on the window for the whole drag; pointer capture can be refused.
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };

    const move = (e: PointerEvent) => {
      if (!s.held || e.pointerId !== s.pid) return;
      const v = view();
      const p = toScene(e.clientX, e.clientY);
      const nx = Math.min(v.r - 10, Math.max(v.l + 10, p.x + s.gx));
      const ny = Math.min(v.b - 10, Math.max(v.t + 10, p.y + s.gy));
      const mx = nx - s.tx;
      const my = ny - s.ty;
      const len = Math.hypot(mx, my);
      if (len > 0.6) {
        s.dirx = s.dirx * 0.5 + (mx / len) * 0.5;
        s.diry = s.diry * 0.5 + (my / len) * 0.5;
        const dl = Math.hypot(s.dirx, s.diry) || 1;
        s.dirx /= dl;
        s.diry /= dl;
      }
      s.tx = nx;
      s.ty = ny;
      s.trail.push({ x: nx, y: ny, t: e.timeStamp });
      while (s.trail.length > 2 && e.timeStamp - s.trail[0].t > 120) s.trail.shift();
    };

    const up = (e: PointerEvent) => {
      if (!s.held || e.pointerId !== s.pid) return;
      s.held = false;
      el.classList.remove("is-held");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const a = s.trail[0];
      const b = s.trail[s.trail.length - 1];
      const dt = Math.max(0.016, (b.t - a.t) / 1000);
      let vx = (b.x - a.x) / dt;
      let vy = (b.y - a.y) / dt;
      const sp = Math.hypot(vx, vy);
      if (sp < 40) {
        // Held still, or moved slowly: keep going the way he was being carried.
        vx = s.dirx * CRUISE;
        vy = s.diry * CRUISE;
      } else if (sp > FASTEST) {
        vx = (vx / sp) * FASTEST;
        vy = (vy / sp) * FASTEST;
      }
      if (calm) {
        vx = 0;
        vy = 0;
      }
      s.vx = vx;
      s.vy = vy;
    };

    // A finger that starts on the sleigh must not scroll the page instead.
    const stopScroll = (e: TouchEvent) => e.preventDefault();

    target.addEventListener("pointerdown", down);
    target.addEventListener("touchstart", stopScroll, { passive: false });

    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (s.held) {
        const px = s.x;
        s.x += (s.tx - s.x) * Math.min(1, dt * 22);
        s.y += (s.ty - s.y) * Math.min(1, dt * 22);
        // Lean and face the way you're carrying him.
        s.vx += ((s.x - px) / dt - s.vx) * 0.2;
      } else if (!calm) {
        const sp = Math.hypot(s.vx, s.vy) || 1;
        const next = sp + (CRUISE - sp) * Math.min(1, dt * 0.9);
        s.vx *= next / sp;
        s.vy *= next / sp;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const v = view();
        if (s.x < v.l - 140 || s.x > v.r + 140 || s.y < v.t - 100 || s.y > v.b + 100) spawn();
      }

      if (Math.abs(s.vx) > 8) s.face = s.vx > 0 ? 1 : -1;
      const want = Math.max(-0.55, Math.min(0.55, Math.atan2(s.held ? 0 : s.vy, Math.abs(s.vx) || 1)));
      s.angle += (want - s.angle) * Math.min(1, dt * 8);
      paint();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      target.removeEventListener("pointerdown", down);
      target.removeEventListener("touchstart", stopScroll);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <g ref={root} className="sky__sleigh">
      <g className="sky__sleigh-bob">
        <g transform="translate(-40 0) scale(0.5)">
          <Sleigh />
        </g>
      </g>
      <rect ref={hit} className="sky__hit" x={-84} y={-34} width={168} height={68} rx={14} />
    </g>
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

/** A pine in the night sky scene: the same tree as the backdrop's. */
function Tree({ x, y, s = 1, tone = "#1f5b4a" }: { x: number; y: number; s?: number; tone?: string }) {
  return <Pine x={x} y={y + 4 * s} h={52 * s} w={40 * s} tone={tone === "#2f7a5f" ? 1 : 2} />;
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
          <linearGradient id="sky-melt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#eef3f9" stopOpacity="1" />
            <stop offset="1" stopColor="#eef3f9" stopOpacity="0" />
          </linearGradient>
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

        <FlyingSleigh />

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

        <g transform={`translate(${cottageX} ${H - 52}) scale(0.26)`}>
          <circle cx={-33} cy={-47} r={90} fill="url(#window-glow)" />
          <Cottage x={0} y={0} />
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
          fill="url(#sky-melt)"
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
      viewBox="-58 -96 146 112"
      aria-hidden
    >
      <HatArt />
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
