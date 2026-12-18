import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useToast } from './Toast';
import {
  SUBSTEP,
  grow,
  makeBall,
  snowmen,
  stability,
  stabilityOnLedge,
  step,
  type Ball,
  type World,
} from '../lib/snow';

/*
 * Snow you can play with.
 *
 *  - Snow falls from the top of the window and settles on anything that can
 *    hold it: cards, tiles, postcards, buttons.
 *  - Press the snow on a ledge and drag: you scoop a snowball, and it grows as
 *    you roll it through more snow.
 *  - Let go gently and it stays. Let go over an edge, or from high up, and it
 *    falls to the floor and breaks.
 *  - Put a smaller ball on a bigger one: while you hold it, a ring shows
 *    whether it would stay (Steady) or slide off (Will slip). That is the same
 *    friction rule the physics uses (see lib/snow.ts). A stable stack of
 *    smaller-on-bigger balls becomes a snowman.
 *
 * Drawn on one canvas above the page. It never captures the pointer except
 * when a press lands on a snowball or on settled snow, so buttons, links and
 * scrolling work as usual everywhere else.
 */

const HOLDERS = '.card, .paper, .postcard, .tile, .btn, .banner, .mode';
const BIN = 6;
const MAX_BALLS = 14;
/** Height of the snowy ground along the bottom of the window. Kept under the action bar's bottom padding. */
const GROUND = 14;
const FLAKE = 'rgba(255,255,255,0.95)';
const FLAKE_EDGE = 'rgba(146,172,208,0.85)';

interface Surf {
  l: number;
  t: number;
  r: number;
  b: number;
  bins: Float32Array;
  bw: number;
  cap: number;
  ground?: boolean;
  /** Off screen or under the header: still solid for snowballs, but no snow lands or shows on it. */
  hidden: boolean;
  /** Per bin: something sits above this point, so snow can't reach it. */
  shadow: Uint8Array;
}

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  s: number;
  ph: number;
  bit: boolean;
  life: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function SnowPlay() {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const { pathname } = useLocation();
  const api = useRef<{ clear: () => void } | null>(null);

  useEffect(() => {
    api.current?.clear();
  }, [pathname]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'snowplay';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    let W = 0;
    let H = 0;
    let floorBins = new Float32Array(8);
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = document.documentElement.clientWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the ground's snow survives a resize, stretched to the new width
      const n = Math.max(8, Math.round(W / BIN));
      if (n !== floorBins.length) {
        const next = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          next[i] = floorBins.length > 8 ? floorBins[Math.min(floorBins.length - 1, Math.floor((i / n) * floorBins.length))] : 0.6 + 0.8 * Math.abs(Math.sin(i * 0.31));
        }
        floorBins = next;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    // ---------- state ----------
    const mounds = new WeakMap<Element, Float32Array>();
    const flakes: Flake[] = [];
    const world: World = { balls: [], rects: [], floor: 0, width: 0 };
    let els: HTMLElement[] = [];
    /** Whether an element sits in a fixed-position box (then its offsets are window coordinates). */
    const fixedBox = new WeakMap<Element, boolean>();
    let lastQuery = -1e9;
    let surfs: Surf[] = [];
    let acc = 0;
    let frameNo = 0;
    let prevScroll = window.scrollY;
    let raf = 0;
    let last = performance.now();
    const started = last;
    let hinted = sessionStorage.getItem('snowplay-hint') === '1';
    let touched = false;

    const ptr = { id: -1, ball: null as Ball | null, cx: 0, cy: 0, hist: [] as { x: number; y: number; t: number }[] };
    const celebrated = new Set<string>();
    const stableFor = new Map<string, number>();

    const off = () => !!document.querySelector('dialog[open]');

    // ---------- surfaces ----------
    function refreshSurfaces(now: number) {
      if (now - lastQuery > 400) {
        lastQuery = now;
        // Only a top that is out in the open collects snow: not a tile or button inside a card,
        // not a card inside a bigger sheet, and nothing inside a dialog.
        els = [...document.querySelectorAll<HTMLElement>(HOLDERS)].filter((e) => !e.closest('dialog') && !e.parentElement?.closest(HOLDERS));
        for (const e of els) {
          let fixed = false;
          for (let n: HTMLElement | null = e; n && !fixed; n = n.parentElement) fixed = getComputedStyle(n).position === 'fixed';
          fixedBox.set(e, fixed);
        }
      }
      const out: Surf[] = [];
      for (const el of els) {
        if (!el.isConnected) continue;
        // Where the box sits in the layout, not where it is drawn this instant: hover and press
        // effects nudge or tilt a card, and a snowman standing on it must not be nudged with it.
        let ox = 0;
        let oy = 0;
        for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) {
          ox += n.offsetLeft;
          oy += n.offsetTop;
        }
        const top0 = fixedBox.get(el) ? oy : oy - window.scrollY;
        const r = { left: ox, top: top0, right: ox + el.offsetWidth, bottom: top0 + el.offsetHeight, width: el.offsetWidth, height: el.offsetHeight };
        if (r.width < 48 || r.height < 18) continue;
        const hidden = r.bottom < 0 || r.top > H + 200 || r.top < 66;
        const n = Math.max(4, Math.round(r.width / BIN));
        let bins = mounds.get(el);
        if (!bins || bins.length !== n) {
          bins = new Float32Array(n);
          // the snow has been falling a while: start with a light dusting
          // only a faint dusting to begin with; the rest has to fall
          const cap = clamp(r.width * 0.03, 6, 14);
          for (let i = 0; i < n; i++) bins[i] = cap * (0.05 + 0.09 * Math.abs(Math.sin(i * 0.37 + r.left)));
          mounds.set(el, bins);
        }
        out.push({
          l: r.left,
          t: r.top,
          r: r.right,
          b: r.bottom,
          bins,
          bw: r.width / n,
          cap: clamp(r.width * 0.03, 6, 14),
          shadow: new Uint8Array(n),
          hidden,
        });
      }
      // the ground along the bottom of the window is a surface too
      out.push({ l: 0, t: H - GROUND, r: W, b: H, bins: floorBins, bw: W / floorBins.length, cap: 16, ground: true, hidden: false, shadow: new Uint8Array(floorBins.length) });
      out.sort((a, b) => a.t - b.t);
      // Snow falls straight down, so a point with another object above it gets none. That goes
      // for every surface including the ground: under a card, or under the button, nothing lands.
      // (An object scrolled wholly above the window doesn't count: snow starts below it.)
      for (const s of out) {
        for (let i = 0; i < s.bins.length; i++) {
          const x = s.l + (i + 0.5) * s.bw;
          let covered = 0;
          for (const o of out) {
            if (o === s || o.ground || o.t >= s.t - 0.5 || o.b <= 0) continue;
            if (x >= o.l && x <= o.r) {
              covered = 1;
              break;
            }
          }
          s.shadow[i] = covered;
          if (covered) s.bins[i] = 0;
        }
      }
      surfs = out;
    }

    const edgeFactor = (s: Surf, x: number) => {
      const e = s.ground ? 1 : Math.min(1, (x - s.l) / 24, (s.r - x) / 24);
      return e * e * (3 - 2 * e);
    };

    function heightAt(s: Surf, x: number) {
      const f = (x - s.l) / s.bw - 0.5;
      const i = clamp(Math.floor(f), 0, s.bins.length - 1);
      const j = Math.min(s.bins.length - 1, i + 1);
      const k = clamp(f - i, 0, 1);
      return (s.bins[i] * (1 - k) + s.bins[j] * k) * edgeFactor(s, x);
    }

    function addSnow(s: Surf, x: number, amount: number) {
      const i = clamp(Math.floor((x - s.l) / s.bw), 0, s.bins.length - 1);
      const put = (idx: number, a: number) => {
        if (idx < 0 || idx >= s.bins.length || s.shadow[idx]) return;
        s.bins[idx] = Math.min(s.cap, s.bins[idx] + a);
      };
      put(i, amount);
      put(i - 1, amount * 0.6);
      put(i + 1, amount * 0.6);
      put(i - 2, amount * 0.2);
      put(i + 2, amount * 0.2);
    }

    /** Snow slumps toward its neighbours, so a mound spreads and levels out. */
    function settle(s: Surf) {
      const b = s.bins;
      for (let i = 0; i < b.length - 1; i++) {
        if (s.shadow[i] || s.shadow[i + 1]) continue;
        const d = b[i] - b[i + 1];
        if (Math.abs(d) > 1.4) {
          const m = (Math.abs(d) - 1.4) * 0.12 * Math.sign(d);
          b[i] -= m;
          b[i + 1] += m;
        }
      }
    }

    /** Remove snow between x0 and x1; returns the volume taken. */
    function take(s: Surf, x0: number, x1: number, frac: number, rate: number) {
      const i0 = clamp(Math.floor((x0 - s.l) / s.bw), 0, s.bins.length - 1);
      const i1 = clamp(Math.floor((x1 - s.l) / s.bw), 0, s.bins.length - 1);
      let vol = 0;
      for (let i = i0; i <= i1; i++) {
        const t = Math.min(s.bins[i], Math.max(s.bins[i] * frac, rate));
        s.bins[i] -= t;
        vol += t * s.bw;
      }
      return vol;
    }

    // ---------- flakes ----------
    function spawnFlake(anywhere: boolean) {
      flakes.push({
        x: Math.random() * W,
        y: anywhere ? Math.random() * H : -6,
        vx: (Math.random() - 0.5) * 10,
        vy: 22 + Math.random() * 30,
        s: 1.1 + Math.random() * 2.1,
        ph: Math.random() * 6.28,
        bit: false,
        life: 0,
      });
    }

    function sprinkle(x: number, y: number, count: number, power: number) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (0.3 + Math.random()) * power;
        flakes.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - power * 0.5,
          s: 1.4 + Math.random() * 2.6,
          ph: 0,
          bit: true,
          life: 0.5 + Math.random() * 0.6,
        });
      }
    }

    const flakeTarget = () => clamp(Math.round(W / 13), 40, 120);
    for (let i = 0; i < flakeTarget() * 0.5; i++) spawnFlake(true);

    // ---------- pointer ----------
    const pageY = () => window.scrollY;

    function hitBall(x: number, y: number): Ball | null {
      for (let i = world.balls.length - 1; i >= 0; i--) {
        const b = world.balls[i];
        if (Math.hypot(b.x - x, b.y - y) <= b.r + 6) return b;
      }
      return null;
    }

    function hitMound(x: number, y: number): Surf | null {
      for (const s of surfs) {
        if (s.hidden || x < s.l || x > s.r) continue;
        const h = heightAt(s, x);
        if (h >= 1.6 && y <= s.t + 3 && y >= s.t - h - 5) return s;
      }
      return null;
    }

    function scoop(s: Surf, x: number, y: number): Ball {
      const vol = take(s, x - 16, x + 16, 0.9, 0);
      const ball = makeBall(x, y + pageY(), Math.max(vol * 1.3, 90));
      world.balls.push(ball);
      if (world.balls.length > MAX_BALLS) {
        const old = world.balls.find((b) => !b.held && b !== ball);
        if (old) {
          sprinkle(old.x, old.y - pageY(), 8, 140);
          world.balls.splice(world.balls.indexOf(old), 1);
        }
      }
      return ball;
    }

    const onDown = (e: PointerEvent) => {
      if (off() || ptr.id !== -1) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      let ball = hitBall(e.clientX, e.clientY + pageY());
      if (!ball) {
        const s = hitMound(e.clientX, e.clientY);
        if (s) ball = scoop(s, e.clientX, e.clientY);
      }
      if (!ball) return;
      e.preventDefault();
      e.stopPropagation();
      touched = true;
      ptr.id = e.pointerId;
      ptr.ball = ball;
      ptr.cx = e.clientX;
      ptr.cy = e.clientY;
      ptr.hist = [{ x: e.clientX, y: e.clientY + pageY(), t: e.timeStamp }];
      ball.held = true;
      ball.vx = 0;
      ball.vy = 0;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== ptr.id) return;
      ptr.cx = e.clientX;
      ptr.cy = e.clientY;
      ptr.hist.push({ x: e.clientX, y: e.clientY + pageY(), t: e.timeStamp });
      while (ptr.hist.length > 2 && e.timeStamp - ptr.hist[0].t > 100) ptr.hist.shift();
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== ptr.id) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      const b = ptr.ball;
      ptr.id = -1;
      ptr.ball = null;
      if (b) {
        b.held = false;
        const a = ptr.hist[0];
        const z = ptr.hist[ptr.hist.length - 1];
        const dt = Math.max(0.016, (z.t - a.t) / 1000);
        let vx = (z.x - a.x) / dt;
        let vy = (z.y - a.y) / dt;
        const sp = Math.hypot(vx, vy);
        if (sp > 1000) {
          vx = (vx / sp) * 1000;
          vy = (vy / sp) * 1000;
        }
        // a hold that was already still is a gentle set-down
        if (e.timeStamp - z.t > 90) {
          vx = 0;
          vy = 0;
        }
        b.vx = vx;
        b.vy = vy;
      }
      // the press began on snow or a ball, so it is not a click on what is underneath
      const stop = (ev: Event) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      window.addEventListener('click', stop, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', stop, true), 80);
    };

    // A finger that starts on snow or a ball must not scroll the page instead.
    const onTouch = (e: TouchEvent) => {
      if (ptr.id !== -1) e.preventDefault();
    };

    window.addEventListener('pointerdown', onDown, { capture: true });
    window.addEventListener('touchstart', onTouch, { capture: true, passive: false });

    // ---------- drawing ----------
    // steady pseudo-random numbers, so the same snow always looks the same
    const hash = (k: number) => {
      const v = Math.sin(k * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };

    /** The snowy ground strip along the bottom of the window. */
    function drawGround(s: Surf) {
      // a soft shadow just above the edge lifts the ground off the hills behind it
      const sh = ctx!.createLinearGradient(0, s.t - 9, 0, s.t + 1);
      sh.addColorStop(0, 'rgba(110,140,190,0)');
      sh.addColorStop(1, 'rgba(110,140,190,0.22)');
      ctx!.fillStyle = sh;
      ctx!.fillRect(0, s.t - 9, W, 10);
      const g = ctx!.createLinearGradient(0, s.t - 2, 0, H);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#c4d5ec');
      ctx!.beginPath();
      ctx!.moveTo(0, H);
      ctx!.lineTo(0, s.t + 2);
      for (let x = 0; x <= W; x += 24) ctx!.lineTo(x, s.t + 1 + Math.sin(x * 0.021) * 1.6 + Math.sin(x * 0.0073 + 2) * 1.4);
      ctx!.lineTo(W, H);
      ctx!.closePath();
      ctx!.fillStyle = g;
      ctx!.fill();
      ctx!.strokeStyle = 'rgba(110,140,186,0.75)';
      ctx!.lineWidth = 1.2;
      ctx!.stroke();
    }

    function drawMound(s: Surf) {
      const n = s.bins.length;
      let max = 0;
      for (let i = 0; i < n; i++) max = Math.max(max, s.bins[i]);
      if (max < 0.4) return;
      const seed = s.ground ? 7.3 : s.l * 0.013;
      const top: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const x = s.l + (i + 0.5) * s.bw;
        // powder is never perfectly smooth
        const lump = 1 + 0.16 * (Math.sin(i * 1.9 + seed) * 0.6 + Math.sin(i * 0.73 + seed * 2.1) * 0.4);
        top.push([x, s.t - s.bins[i] * edgeFactor(s, x) * lump]);
      }
      const crest = () => {
        ctx!.moveTo(top[0][0], top[0][1]);
        for (let i = 0; i < top.length - 1; i++) {
          ctx!.quadraticCurveTo(top[i][0], top[i][1], (top[i][0] + top[i + 1][0]) / 2, (top[i][1] + top[i + 1][1]) / 2);
        }
        ctx!.lineTo(top[n - 1][0], top[n - 1][1]);
      };
      // body: bright on top, bluish where it sits in shadow on the surface
      ctx!.beginPath();
      ctx!.moveTo(s.l + 2, s.t + 1);
      ctx!.lineTo(top[0][0], top[0][1]);
      crest();
      ctx!.lineTo(s.r - 2, s.t + 1);
      ctx!.closePath();
      const g = ctx!.createLinearGradient(0, s.t - max, 0, s.t + 1);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#f1f6fd');
      g.addColorStop(1, '#cddcef');
      ctx!.fillStyle = g;
      ctx!.fill();
      ctx!.strokeStyle = 'rgba(122,150,194,0.9)';
      ctx!.lineWidth = 1.2;
      ctx!.lineJoin = 'round';
      ctx!.stroke();
      // a bright crest just inside the outline gives it volume
      ctx!.save();
      ctx!.translate(0, 1.6);
      ctx!.beginPath();
      crest();
      ctx!.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx!.lineWidth = 1.7;
      ctx!.stroke();
      ctx!.restore();
      // powdery specks
      for (let i = 0; i < n; i++) {
        const h = s.t - top[i][1];
        if (h < 2.2 || hash(i + seed) < 0.74) continue;
        const px = top[i][0] + (hash(i * 3.1 + seed) - 0.5) * s.bw;
        const py = top[i][1] + 1.5 + hash(i * 5.7 + seed) * h * 0.55;
        ctx!.beginPath();
        ctx!.arc(px, py, 0.8 + hash(i * 9.3) * 0.8, 0, Math.PI * 2);
        ctx!.fillStyle = 'rgba(255,255,255,0.95)';
        ctx!.fill();
        ctx!.strokeStyle = 'rgba(150,176,214,0.5)';
        ctx!.lineWidth = 0.6;
        ctx!.stroke();
      }
    }

    function drawBall(b: Ball, sc: number) {
      const y = b.y - sc;
      if (y < -80 || y > H + 80) return;
      const g = ctx!.createRadialGradient(b.x - b.r * 0.35, y - b.r * 0.4, b.r * 0.1, b.x, y, b.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#c9d8ec');
      if (b.held) {
        ctx!.shadowColor = 'rgba(30,50,90,0.35)';
        ctx!.shadowBlur = 14;
        ctx!.shadowOffsetY = 6;
      }
      ctx!.beginPath();
      ctx!.arc(b.x, y, b.r, 0, Math.PI * 2);
      ctx!.fillStyle = g;
      ctx!.fill();
      ctx!.shadowColor = 'transparent';
      ctx!.shadowBlur = 0;
      ctx!.shadowOffsetY = 0;
      ctx!.strokeStyle = 'rgba(120,146,186,0.85)';
      ctx!.lineWidth = 1.3;
      ctx!.stroke();
      ctx!.beginPath();
      ctx!.arc(b.x - b.r * 0.3, y - b.r * 0.35, b.r * 0.22, 0, Math.PI * 2);
      ctx!.fillStyle = 'rgba(255,255,255,0.8)';
      ctx!.fill();
    }

    function drawSnowman(stack: Ball[], sc: number) {
      const head = stack[stack.length - 1];
      const hy = head.y - sc;
      const r = head.r;
      if (r < 8) return;
      const dot = (x: number, y: number, rad: number, col = '#26232e') => {
        ctx!.beginPath();
        ctx!.arc(x, y, rad, 0, Math.PI * 2);
        ctx!.fillStyle = col;
        ctx!.fill();
      };
      // arms, from the middle ball (or the body of a two-ball man)
      const arm = stack[Math.max(0, stack.length - 2)];
      const ay = arm.y - sc - arm.r * 0.1;
      ctx!.strokeStyle = '#5a3a2b';
      ctx!.lineCap = 'round';
      ctx!.lineWidth = Math.max(2, r * 0.12);
      for (const dir of [-1, 1]) {
        const x0 = arm.x + dir * arm.r * 0.92;
        const x1 = arm.x + dir * (arm.r + r * 1.1);
        ctx!.beginPath();
        ctx!.moveTo(x0, ay);
        ctx!.lineTo(x1, ay - r * 0.8);
        ctx!.moveTo(x0 + dir * (x1 - x0) * 0.6, ay - r * 0.48);
        ctx!.lineTo(x0 + dir * (x1 - x0) * 0.9, ay - r * 0.15);
        ctx!.stroke();
      }
      // buttons
      for (const bl of stack.slice(0, -1)) {
        for (const k of [-0.32, 0, 0.32]) dot(bl.x, bl.y - sc + bl.r * k, Math.max(1.6, bl.r * 0.07));
      }
      // scarf
      ctx!.strokeStyle = '#c8372d';
      ctx!.lineWidth = Math.max(3, r * 0.3);
      ctx!.beginPath();
      ctx!.arc(head.x, hy, r * 0.96, Math.PI * 0.18, Math.PI * 0.82);
      ctx!.stroke();
      ctx!.fillStyle = '#c8372d';
      ctx!.fillRect(head.x + r * 0.28, hy + r * 0.8, Math.max(4, r * 0.3), r * 0.7);
      // face
      dot(head.x - r * 0.3, hy - r * 0.2, Math.max(1.6, r * 0.09));
      dot(head.x + r * 0.3, hy - r * 0.2, Math.max(1.6, r * 0.09));
      ctx!.beginPath();
      ctx!.moveTo(head.x + r * 0.04, hy + r * 0.02);
      ctx!.lineTo(head.x + r * 0.86, hy + r * 0.12);
      ctx!.lineTo(head.x + r * 0.04, hy + r * 0.22);
      ctx!.closePath();
      ctx!.fillStyle = '#f08a3c';
      ctx!.fill();
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (0.25 + i * 0.125);
        dot(head.x + Math.cos(a) * r * 0.55, hy + Math.sin(a) * r * 0.5 + r * 0.05, Math.max(1, r * 0.045));
      }
      // hat on a tall snowman
      if (stack.length >= 3) {
        ctx!.fillStyle = '#26232e';
        ctx!.fillRect(head.x - r * 0.95, hy - r * 0.92, r * 1.9, r * 0.18);
        ctx!.fillRect(head.x - r * 0.55, hy - r * 1.65, r * 1.1, r * 0.8);
        ctx!.fillStyle = '#c8372d';
        ctx!.fillRect(head.x - r * 0.55, hy - r * 1.12, r * 1.1, r * 0.14);
      }
    }

    function drawHold(b: Ball, sc: number) {
      const y = b.y - sc;
      let label = '';
      let col = '';
      const judge = (ratio: number) => {
        if (ratio <= 0.85) {
          label = 'Steady';
          col = '#2f9e6f';
        } else if (ratio <= 1.05) {
          label = 'Wobbly';
          col = '#d99a1c';
        } else {
          label = 'Will slip';
          col = '#c8372d';
        }
      };
      // another ball just underneath?
      let under: Ball | null = null;
      let best = Infinity;
      for (const o of world.balls) {
        if (o === b || o.y < b.y - b.r * 0.2) continue;
        const gap = Math.hypot(o.x - b.x, o.y - b.y) - (o.r + b.r);
        if (gap < 34 && gap < best) {
          best = gap;
          under = o;
        }
      }
      if (under) judge(stability(b, under).ratio);
      else {
        // a ledge just underneath? only its corner can tip the ball
        for (const s of surfs) {
          const bottom = y + b.r;
          if (bottom < s.t - 34 || bottom > s.t + 6 || b.x < s.l - b.r || b.x > s.r + b.r) continue;
          judge(stabilityOnLedge(b.x, b.r, s.l, s.r).ratio);
          break;
        }
      }
      if (!label) return;
      ctx!.save();
      ctx!.setLineDash([5, 4]);
      ctx!.strokeStyle = col;
      ctx!.lineWidth = 2.2;
      ctx!.beginPath();
      ctx!.arc(b.x, y, b.r + 7, 0, Math.PI * 2);
      ctx!.stroke();
      ctx!.restore();
      ctx!.font = '600 12px Inter, system-ui, sans-serif';
      const w = ctx!.measureText(label).width + 14;
      const lx = b.x - w / 2;
      const ly = y - b.r - 34;
      ctx!.fillStyle = col;
      ctx!.beginPath();
      ctx!.roundRect(lx, ly, w, 20, 10);
      ctx!.fill();
      ctx!.fillStyle = '#fff';
      ctx!.textAlign = 'center';
      ctx!.textBaseline = 'middle';
      ctx!.fillText(label, b.x, ly + 10.5);
    }

    // ---------- frame ----------
    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frameNo++;
      const sc = pageY();
      refreshSurfaces(now);

      // flakes
      const target = flakeTarget();
      let guard = 0;
      while (flakes.length < target && guard++ < 2) if (Math.random() < 0.6) spawnFlake(false);
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        if (f.bit) {
          f.vy += 900 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.life -= dt;
          if (f.life <= 0 || f.y > H + 10) flakes.splice(i, 1);
          continue;
        }
        f.ph += dt * 1.4;
        const py = f.y;
        f.x += (f.vx + Math.sin(f.ph) * 14) * dt;
        f.y += f.vy * dt;
        if (f.y > H + 8 || f.x < -10 || f.x > W + 10) {
          flakes.splice(i, 1);
          continue;
        }
        for (const s of surfs) {
          if (s.hidden) continue;
          if (py < s.t && f.y >= s.t && f.x > s.l + 3 && f.x < s.r - 3) {
            addSnow(s, f.x, f.s * 0.42);
            flakes.splice(i, 1);
            break;
          }
        }
      }
      if (frameNo % 2 === 0) for (const s of surfs) settle(s);

      // balls
      // The floor is the bottom of the window, so a ball that falls breaks where you can see it.
      // Balls already lying on it stay with the window as the page scrolls.
      const dScroll = sc - prevScroll;
      prevScroll = sc;
      if (dScroll !== 0 && world.floor > 0) {
        for (const b of world.balls) if (!b.held && b.y + b.r >= world.floor - 2) b.y += dScroll;
      }
      world.floor = H + sc - GROUND;
      world.width = W;
      world.rects = surfs.filter((s) => !s.ground).map((s) => ({ l: s.l, t: s.t + sc, r: s.r, b: s.b + sc }));
      acc += dt;
      while (acc >= SUBSTEP) {
        acc -= SUBSTEP;
        const h = ptr.ball;
        if (h) {
          const k = 22;
          let vx = (ptr.cx - h.x) * k;
          let vy = (ptr.cy + sc - h.y) * k;
          const sp = Math.hypot(vx, vy);
          if (sp > 1800) {
            vx = (vx / sp) * 1800;
            vy = (vy / sp) * 1800;
          }
          h.vx = vx;
          h.vy = vy;
        }
        for (const burst of step(world, SUBSTEP)) sprinkle(burst.x, burst.y - sc, Math.round(8 + burst.r * 0.8), 120 + burst.r * 5);
      }

      // rolling a held ball through snow gathers it
      const h = ptr.ball;
      if (h) {
        const speed = Math.hypot(h.vx, h.vy);
        if (speed > 40) {
          const bottom = h.y - sc + h.r;
          for (const s of surfs) {
            if (s.hidden || h.x < s.l - 4 || h.x > s.r + 4) continue;
            if (bottom < s.t - s.cap - 6 || bottom > s.t + 8) continue;
            const vol = take(s, Math.max(s.l, h.x - h.r), Math.min(s.r, h.x + h.r), 0, 0.5 * Math.min(1, speed / 450));
            if (vol > 0) grow(h, vol * 1.25);
          }
        }
      }

      // snowmen
      const men = snowmen(world.balls);
      const seen = new Set<string>();
      for (const stack of men) {
        const key = `${stack[stack.length - 1].id}:${stack.length}`;
        seen.add(key);
        const t = (stableFor.get(key) ?? 0) + dt;
        stableFor.set(key, t);
        if (t > 0.7 && !celebrated.has(key)) {
          celebrated.add(key);
          const top = stack[stack.length - 1];
          sprinkle(top.x, top.y - sc - top.r, 18, 160);
          toastRef.current('You built a snowman!');
        }
      }
      for (const k of [...stableFor.keys()]) if (!seen.has(k)) stableFor.delete(k);

      // a hint, once, when there is something to play with
      if (!hinted && !touched && now - started > 7000 && surfs.length) {
        hinted = true;
        sessionStorage.setItem('snowplay-hint', '1');
        toastRef.current('Press the snow on a card and drag to roll a snowball');
      }

      // draw
      ctx!.clearRect(0, 0, W, H);
      for (const s of surfs) if (s.ground) drawGround(s);
      for (const s of surfs) if (!s.hidden) drawMound(s);
      ctx!.lineWidth = 0.8;
      for (const f of flakes) {
        ctx!.globalAlpha = f.bit ? clamp(f.life * 2, 0, 1) : 1;
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.s, 0, Math.PI * 2);
        ctx!.fillStyle = FLAKE;
        ctx!.fill();
        ctx!.strokeStyle = FLAKE_EDGE;
        ctx!.stroke();
      }
      ctx!.globalAlpha = 1;
      for (const b of world.balls) if (!b.held) drawBall(b, sc);
      for (const stack of men) drawSnowman(stack, sc);
      if (h) {
        drawBall(h, sc);
        drawHold(h, sc);
      }
    }
    raf = requestAnimationFrame(frame);

    // for looking at it from the browser console while developing
    if (import.meta.env.DEV) {
      (window as unknown as { __snow?: unknown }).__snow = { world, surfaces: () => surfs, flakes };
    }

    api.current = {
      clear: () => {
        for (const b of world.balls) sprinkle(b.x, b.y - pageY(), 6, 100);
        world.balls = [];
        ptr.ball = null;
        celebrated.clear();
        stableFor.clear();
      },
    };

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('touchstart', onTouch, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      canvas.remove();
      api.current = null;
    };
  }, []);

  return null;
}
