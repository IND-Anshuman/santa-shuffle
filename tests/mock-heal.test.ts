import { describe, expect, it } from 'vitest';
import { planHeal } from '../src/lib/draw';

// A ring of 8: a->b->c->d->e->f->g->h->a. "d" drops out, so "c" (d's Santa) must move.
const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const assign = Object.fromEntries(ids.map((g, i) => [g, ids[(i + 1) % ids.length]]));
const anyone = () => true;

describe('heal respects people who already bought', () => {
  it('a full redraw keeps every bought giver on their recipient', () => {
    const bought = new Set(['a', 'f', 'c']);
    for (let run = 0; run < 50; run++) {
      const plan = planHeal(assign, 'd', 'full', anyone, true, bought);
      expect(plan.possible).toBe(true);
      expect(plan.next.a).toBe('b');
      expect(plan.next.f).toBe('g');
      // c gave to the dropout, so c has to move even though c had bought
      expect(plan.next.c).not.toBe('d');
      expect(plan.changed).toContain('c');
    }
  });

  it('nobody is left out or drawn twice after the repair', () => {
    const plan = planHeal(assign, 'd', 'full', anyone, true, new Set(['a']));
    const givers = Object.keys(plan.next).sort();
    const recipients = Object.values(plan.next).sort();
    expect(givers).toEqual(ids.filter((x) => x !== 'd'));
    expect(recipients).toEqual(givers);
    expect(givers.every((g) => plan.next[g] !== g)).toBe(true);
  });
});
