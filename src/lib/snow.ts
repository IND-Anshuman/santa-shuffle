// Snowball physics. Pure (no DOM), so it can be tested on its own.
//
// Balls are discs. They don't spin; instead snow is sticky, which is modelled
// as Coulomb friction with coefficient MU. That gives one honest rule for
// balance, used everywhere (a ball on another ball, or on the corner of a card):
//
//     a ball stays put if  tan(theta) <= MU
//
// where theta is the angle between "straight up" and the line from the
// contact point to the ball's centre. Put a small ball right on top of a big
// one (theta ~ 0) and it stays; nudge it off-centre until theta passes
// atan(MU) ~ 27 degrees and it slides off. `stability` reports exactly that.

export const G = 1600; // px/s^2
export const MU = 0.5; // snow on snow, snow on a ledge
export const BOUNCE = 0.06; // snow barely bounces
export const BREAK_SPEED = 620; // px/s into a surface, about a 120px drop
export const R_MIN = 5;
export const R_MAX = 50;
export const SUBSTEP = 1 / 120;

export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Cross-section area; the radius follows from it. */
  area: number;
  r: number;
  held: boolean;
  /** Touched something this step. */
  touching: boolean;
  /** How long it has been (nearly) still while touching something. */
  rest: number;
}

export interface World {
  balls: Ball[];
  rects: Rect[];
  /** y of the floor, in the same space as the balls. */
  floor: number;
  width: number;
}

export interface Burst {
  x: number;
  y: number;
  r: number;
  speed: number;
}

let counter = 1;

export const radiusOf = (area: number) => Math.max(R_MIN, Math.min(R_MAX, Math.sqrt(area / Math.PI)));

export function makeBall(x: number, y: number, area: number): Ball {
  return { id: counter++, x, y, vx: 0, vy: 0, area, r: radiusOf(area), held: false, touching: false, rest: 0 };
}

export function grow(b: Ball, extraArea: number) {
  b.area += extraArea;
  b.r = radiusOf(b.area);
}

const mass = (b: Ball) => b.r * b.r;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export interface Stability {
  /** tan(theta) of the contact. */
  tan: number;
  /** tan / MU: at or below 1 the ball holds. */
  ratio: number;
  steady: boolean;
}

/** Would `upper` stay on top of a thing whose contact is `offset` sideways from the upper ball's centre? */
export function holdsAt(offset: number, reach: number): Stability {
  const sin = Math.min(1, Math.abs(offset) / Math.max(reach, 1e-6));
  const tan = sin >= 1 ? Infinity : sin / Math.sqrt(1 - sin * sin);
  return { tan, ratio: tan / MU, steady: tan <= MU };
}

/** A ball resting on another ball. */
export function stability(upper: Pick<Ball, 'x' | 'r'>, lower: Pick<Ball, 'x' | 'r'>): Stability {
  return holdsAt(upper.x - lower.x, upper.r + lower.r);
}

/** A ball over the top face of a ledge spanning [l, r]: only the corner can tip it. */
export function stabilityOnLedge(ballX: number, ballR: number, l: number, r: number): Stability {
  const out = Math.max(l - ballX, ballX - r, 0);
  return holdsAt(out, ballR);
}

// Contacts are settled in two phases. First velocities (so a ball that is
// resting on something never gains speed into it, and static friction holds),
// then, after moving, any leftover overlap is pushed out. Doing it the other
// way round makes balls creep sideways down slopes they should stay on.

const CONTACT = 0.6; // closer than this counts as touching
const SLOP = 0.25; // overlap we tolerate
const PUSH = 0.8; // how much of the remaining overlap to remove per pass
const VEL_PASSES = 4;
const POS_PASSES = 3;

type Broken = Map<Ball, number>;

/** Velocity response of a ball against something immovable whose surface faces along (nx, ny). */
function stopAgainst(b: Ball, nx: number, ny: number, broken: Broken, canBreak: boolean) {
  b.touching = true;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return;
  if (canBreak && !b.held && -vn > BREAK_SPEED && !broken.has(b)) broken.set(b, -vn);
  const e = -vn > 140 ? BOUNCE : 0;
  const jn = -(1 + e) * vn;
  b.vx += jn * nx;
  b.vy += jn * ny;
  // friction along the surface, limited by how hard we're pressed into it
  const tx = -ny;
  const ty = nx;
  const vt = b.vx * tx + b.vy * ty;
  const jt = clamp(-vt, -MU * jn, MU * jn);
  b.vx += jt * tx;
  b.vy += jt * ty;
}

interface Touch {
  nx: number;
  ny: number;
  /** Distance between the ball's edge and the surface; negative when overlapping. */
  gap: number;
}

function touchRect(b: Ball, rc: Rect): Touch | null {
  if (b.x + b.r + CONTACT < rc.l || b.x - b.r - CONTACT > rc.r || b.y + b.r + CONTACT < rc.t || b.y - b.r - CONTACT > rc.b) {
    return null;
  }
  const cx = clamp(b.x, rc.l, rc.r);
  const cy = clamp(b.y, rc.t, rc.b);
  const dx = b.x - cx;
  const dy = b.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    const gap = d - b.r;
    return gap < CONTACT ? { nx: dx / d, ny: dy / d, gap } : null;
  }
  // centre is inside: leave by the nearest side
  const toL = b.x - rc.l;
  const toR = rc.r - b.x;
  const toT = b.y - rc.t;
  const toB = rc.b - b.y;
  const m = Math.min(toL, toR, toT, toB);
  if (m === toT) return { nx: 0, ny: -1, gap: -(toT + b.r) };
  if (m === toL) return { nx: -1, ny: 0, gap: -(toL + b.r) };
  if (m === toR) return { nx: 1, ny: 0, gap: -(toR + b.r) };
  return { nx: 0, ny: 1, gap: -(toB + b.r) };
}

function settleVelocities(w: World, broken: Broken) {
  for (const b of w.balls) {
    for (const rc of w.rects) {
      const t = touchRect(b, rc);
      if (t) stopAgainst(b, t.nx, t.ny, broken, true);
    }
    if (w.floor - (b.y + b.r) < CONTACT) stopAgainst(b, 0, -1, broken, true);
    if (b.x - b.r < CONTACT) stopAgainst(b, 1, 0, broken, false);
    if (w.width - (b.x + b.r) < CONTACT) stopAgainst(b, -1, 0, broken, false);
  }
  for (let i = 0; i < w.balls.length; i++) {
    for (let j = i + 1; j < w.balls.length; j++) {
      const a = w.balls[i];
      const b = w.balls[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const rs = a.r + b.r;
      const d = Math.hypot(dx, dy) || 1e-4;
      if (d - rs >= CONTACT) continue;
      const nx = dx / d;
      const ny = dy / d;
      const ia = a.held ? 0 : 1 / mass(a);
      const ib = b.held ? 0 : 1 / mass(b);
      const sum = ia + ib;
      if (sum === 0) continue;
      a.touching = true;
      b.touching = true;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv >= 0) continue;
      // A hand moving a held ball can be as fast as it likes: that shoves others, it doesn't shatter them.
      if (-rv > BREAK_SPEED && !a.held && !b.held) {
        const weak = a.r < b.r ? a : b;
        if (!broken.has(weak)) broken.set(weak, -rv);
      }
      const e = -rv > 140 ? BOUNCE : 0;
      const jn = (-(1 + e) * rv) / sum;
      a.vx -= jn * ia * nx;
      a.vy -= jn * ia * ny;
      b.vx += jn * ib * nx;
      b.vy += jn * ib * ny;
      const tx = -ny;
      const ty = nx;
      const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
      const jt = clamp(-vt / sum, -MU * jn, MU * jn);
      a.vx -= jt * ia * tx;
      a.vy -= jt * ia * ty;
      b.vx += jt * ib * tx;
      b.vy += jt * ib * ty;
    }
  }
}

function pushOut(w: World) {
  for (const b of w.balls) {
    for (const rc of w.rects) {
      const t = touchRect(b, rc);
      if (t && t.gap < -SLOP) {
        const pen = (-t.gap - SLOP) * PUSH;
        b.x += t.nx * pen;
        b.y += t.ny * pen;
      }
    }
    const over = b.y + b.r - w.floor;
    if (over > SLOP) b.y -= (over - SLOP) * PUSH;
    if (b.x - b.r < -SLOP) b.x += (-(b.x - b.r) - SLOP) * PUSH;
    const overR = b.x + b.r - w.width;
    if (overR > SLOP) b.x -= (overR - SLOP) * PUSH;
  }
  for (let i = 0; i < w.balls.length; i++) {
    for (let j = i + 1; j < w.balls.length; j++) {
      const a = w.balls[i];
      const b = w.balls[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const rs = a.r + b.r;
      const d = Math.hypot(dx, dy) || 1e-4;
      const pen = rs - d - SLOP;
      if (pen <= 0) continue;
      const ia = a.held ? 0 : 1 / mass(a);
      const ib = b.held ? 0 : 1 / mass(b);
      const sum = ia + ib;
      if (sum === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      a.x -= (nx * pen * PUSH * ia) / sum;
      a.y -= (ny * pen * PUSH * ia) / sum;
      b.x += (nx * pen * PUSH * ib) / sum;
      b.y += (ny * pen * PUSH * ib) / sum;
    }
  }
}

/** Advance the world by dt seconds. Returns the balls that broke (already removed). */
export function step(w: World, dt: number): Burst[] {
  const broken: Broken = new Map();
  for (const b of w.balls) {
    b.touching = false;
    if (!b.held) b.vy += G * dt;
  }
  for (let i = 0; i < VEL_PASSES; i++) settleVelocities(w, broken);
  for (const b of w.balls) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  for (let i = 0; i < POS_PASSES; i++) pushOut(w);

  // Snow that has been still for a moment goes to sleep. (Not instantly: a ball on a
  // slope it can barely hold would otherwise never get the chance to start sliding.)
  for (const b of w.balls) {
    const still = b.touching && !b.held && b.vx * b.vx + b.vy * b.vy < 144;
    b.rest = still ? b.rest + dt : 0;
    if (still && b.rest > 0.25) {
      b.vx = 0;
      b.vy = 0;
    }
  }
  const out: Burst[] = [];
  if (broken.size) {
    w.balls = w.balls.filter((b) => {
      const impact = broken.get(b);
      if (impact === undefined) return true;
      out.push({ x: b.x, y: b.y, r: b.r, speed: impact });
      return false;
    });
  }
  return out;
}

/** Balls at rest on another ball: id of the ball -> the ball under it. */
export function supports(balls: Ball[]): Map<number, Ball> {
  const map = new Map<number, Ball>();
  for (const b of balls) {
    if (b.held || b.vx * b.vx + b.vy * b.vy > 900) continue;
    let best: Ball | null = null;
    let bestDx = Infinity;
    for (const s of balls) {
      if (s === b || s.y <= b.y) continue;
      const gap = Math.hypot(b.x - s.x, b.y - s.y) - (b.r + s.r);
      if (gap > 4) continue;
      const dx = Math.abs(b.x - s.x);
      if (dx < bestDx) {
        best = s;
        bestDx = dx;
      }
    }
    if (best) map.set(b.id, best);
  }
  return map;
}

/**
 * Stacks that count as a snowman: two or more balls, each steady on the one
 * below and no bigger than it. Each stack is listed bottom first.
 */
export function snowmen(balls: Ball[]): Ball[][] {
  const under = supports(balls);
  const above = new Map<number, Ball>();
  for (const b of balls) {
    const s = under.get(b.id);
    if (s && stability(b, s).steady && b.r <= s.r * 1.02) above.set(s.id, b);
  }
  const stacks: Ball[][] = [];
  for (const base of balls) {
    const isBase = !(under.has(base.id) && stability(base, under.get(base.id)!).steady && base.r <= under.get(base.id)!.r * 1.02);
    if (!isBase) continue;
    const chain = [base];
    for (let top = above.get(base.id); top && chain.length < 4; top = above.get(top.id)) chain.push(top);
    if (chain.length >= 2) stacks.push(chain);
  }
  return stacks;
}
