import { describe, expect, it } from 'vitest';
import {
  BREAK_SPEED,
  G,
  MU,
  SUBSTEP,
  holdsAt,
  makeBall,
  snowmen,
  stability,
  stabilityOnLedge,
  step,
  type Ball,
  type Rect,
  type World,
} from '../src/lib/snow';

const area = (r: number) => Math.PI * r * r;
const FLOOR = 800;

const world = (balls: Ball[], rects: Rect[] = []): World => ({ balls, rects, floor: FLOOR, width: 1000 });

function run(w: World, seconds: number) {
  const broken = [];
  for (let t = 0; t < seconds; t += SUBSTEP) broken.push(...step(w, SUBSTEP));
  return broken;
}

/** A ball resting on the floor. */
const onFloor = (x: number, r: number) => makeBall(x, FLOOR - r, area(r));

describe('the balance rule', () => {
  it('a ball straight on top is steady, and one far off to the side is not', () => {
    expect(holdsAt(0, 60).steady).toBe(true);
    expect(holdsAt(60 * 0.3, 60).steady).toBe(true);
    expect(holdsAt(60 * 0.8, 60).steady).toBe(false);
  });

  it('the limit is exactly where tan(theta) reaches the friction coefficient', () => {
    const edge = Math.sin(Math.atan(MU)); // sin of the steepest angle that holds
    expect(holdsAt(edge * 100 - 0.01, 100).steady).toBe(true);
    expect(holdsAt(edge * 100 + 0.01, 100).steady).toBe(false);
  });

  it('a ball past the corner of a ledge tips; one over the surface does not', () => {
    expect(stabilityOnLedge(50, 20, 0, 100).steady).toBe(true);
    expect(stabilityOnLedge(105, 20, 0, 100).steady).toBe(true); // centre just past the edge, still held
    expect(stabilityOnLedge(112, 20, 0, 100).steady).toBe(false);
  });
});

describe('landing and resting', () => {
  it('a ball set down gently stays where it is', () => {
    const b = makeBall(300, FLOOR - 40 - 20, area(20)); // 20px above the floor
    const w = world([b]);
    const gone = run(w, 2);
    expect(gone).toHaveLength(0);
    expect(w.balls).toHaveLength(1);
    expect(b.y).toBeCloseTo(FLOOR - 20, 0);
    expect(Math.hypot(b.vx, b.vy)).toBeLessThan(1);
  });

  it('a ball that falls from high up breaks', () => {
    const b = makeBall(300, FLOOR - 400, area(20));
    const w = world([b]);
    const gone = run(w, 3);
    expect(gone).toHaveLength(1);
    expect(w.balls).toHaveLength(0);
    expect(gone[0].speed).toBeGreaterThan(BREAK_SPEED);
  });

  it('where it breaks is about a 120px drop, as promised', () => {
    const fall = (h: number) => {
      const b = makeBall(300, FLOOR - 20 - h, area(20));
      const w = world([b]);
      run(w, 3);
      return w.balls.length;
    };
    const fromG = (v: number) => (v * v) / (2 * G);
    expect(fall(fromG(BREAK_SPEED) * 0.7)).toBe(1); // gentler than the limit: survives
    expect(fall(fromG(BREAK_SPEED) * 1.6)).toBe(0); // well past it: breaks
  });

  it('lands on top of a card and stays there', () => {
    const card: Rect = { l: 200, t: 500, r: 600, b: 700 };
    const b = makeBall(400, 500 - 20 - 30, area(20));
    const w = world([b], [card]);
    run(w, 2);
    expect(w.balls).toHaveLength(1);
    expect(b.y).toBeCloseTo(500 - 20, 0);
  });

  it('left on the very corner of a card, it drops off and then breaks on the floor', () => {
    const card: Rect = { l: 200, t: 300, r: 600, b: 700 };
    // centre well past the right edge: the corner can't hold it
    const b = makeBall(600 + 14, 300 - 20, area(20));
    const w = world([b], [card]);
    const gone = run(w, 3);
    expect(b.x).toBeGreaterThan(600); // went outward, off the card
    expect(gone).toHaveLength(1); // 400px fall to the floor
  });

  it('a ball whose centre is over the card stays even when it hangs over the edge a little', () => {
    const card: Rect = { l: 200, t: 300, r: 600, b: 700 };
    const b = makeBall(600 - 5, 300 - 20, area(20));
    const w = world([b], [card]);
    run(w, 2);
    expect(w.balls).toHaveLength(1);
    expect(b.y).toBeCloseTo(280, 0);
  });
});

describe('stacking and snowmen', () => {
  function stackOn(offsetFraction: number) {
    const big = onFloor(400, 40);
    const small = makeBall(400 + offsetFraction * (40 + 20), FLOOR - 80 - 20 - 6, area(20));
    const w = world([big, small]);
    run(w, 3);
    return { big, small, w };
  }

  it('a small ball placed on top of a big one stays, if it is centred well enough', () => {
    const { big, small } = stackOn(0.1);
    expect(small.y).toBeLessThan(big.y);
    expect(Math.abs(small.x - big.x)).toBeLessThan(0.3 * 60);
    expect(Math.hypot(small.vx, small.vy)).toBeLessThan(1);
    expect(stability(small, big).steady).toBe(true);
  });

  it('it also stays a bit off-centre, up to the friction limit', () => {
    const { big, small } = stackOn(0.35);
    expect(small.y).toBeLessThan(big.y - 40); // still up on top
    expect(stability(small, big).steady).toBe(true);
  });

  it('too far off-centre, it slides down off the side', () => {
    const { big, small } = stackOn(0.7);
    expect(small.y).toBeGreaterThan(big.y); // ended up beside it, not on it
  });

  it('a centred small-on-big stack is recognised as a snowman', () => {
    const { w } = stackOn(0.05);
    const men = snowmen(w.balls);
    expect(men).toHaveLength(1);
    expect(men[0].map((b) => b.r)).toEqual([40, 20]);
  });

  it('three balls, biggest at the bottom, make a taller snowman', () => {
    const big = onFloor(400, 44);
    const mid = makeBall(400, FLOOR - 88 - 30 - 2, area(30));
    const head = makeBall(400, FLOOR - 88 - 60 - 20 - 4, area(20));
    const w = world([big, mid, head]);
    run(w, 3);
    const men = snowmen(w.balls);
    expect(men).toHaveLength(1);
    expect(men[0]).toHaveLength(3);
  });

  it('a big ball on a small one is not a snowman', () => {
    const small = onFloor(400, 20);
    const big = makeBall(400, FLOOR - 40 - 40 - 2, area(40));
    const w = world([small, big]);
    run(w, 3);
    expect(snowmen(w.balls)).toHaveLength(0);
  });

  it('two balls side by side on the floor are not a snowman', () => {
    const w = world([onFloor(300, 30), onFloor(380, 20)]);
    run(w, 2);
    expect(snowmen(w.balls)).toHaveLength(0);
  });
});

describe('being held', () => {
  it('a held ball ignores gravity and can push a resting ball', () => {
    const a = onFloor(300, 20);
    const held = makeBall(250, FLOOR - 20, area(20));
    held.held = true;
    held.vx = 100; // dragged to the right
    const w = world([a, held]);
    run(w, 0.6);
    expect(held.y).toBeCloseTo(FLOOR - 20, 0); // no gravity on the held ball
    expect(a.x).toBeGreaterThan(300); // shoved along
  });

  it('a held ball is never broken, however fast it is moved', () => {
    const b = makeBall(300, FLOOR - 200, area(20));
    b.held = true;
    b.vy = 2000;
    const w = world([b]);
    const gone = run(w, 0.5);
    expect(gone).toHaveLength(0);
  });

  it('a fast held ball shoves a resting one without breaking it', () => {
    const resting = onFloor(400, 30);
    const held = makeBall(300, FLOOR - 20, area(20));
    held.held = true;
    held.vx = 1500; // far faster than the break speed
    const w = world([resting, held]);
    const gone = run(w, 0.25);
    expect(gone).toHaveLength(0);
    expect(w.balls).toContain(resting);
  });

  it('two loose balls that collide hard do break, the smaller one', () => {
    const big = onFloor(500, 40);
    const small = makeBall(300, FLOOR - 20, area(20));
    small.vx = 1100;
    const w = world([big, small]);
    const gone = run(w, 0.6);
    expect(gone.length).toBeGreaterThanOrEqual(1);
    expect(w.balls).toContain(big);
  });
});
