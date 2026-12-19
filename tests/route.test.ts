import { describe, expect, it } from 'vitest';
import { cityOf, distanceKm, postingLead, routeAdvice, transitDays } from '../src/lib/route';

describe('cities', () => {
  it('knows common spellings and old names', () => {
    expect(cityOf('  bombay ')?.name).toBe('Mumbai');
    expect(cityOf('Bangalore')?.name).toBe('Bengaluru');
    expect(cityOf('Gurgaon, Haryana')?.name).toBe('Gurugram');
    expect(cityOf('New Delhi')?.name).toBe('Delhi');
    expect(cityOf('Atlantis')).toBeNull();
    expect(cityOf('')).toBeNull();
  });
});

describe('distance and courier days', () => {
  it('measures straight-line distance between cities', () => {
    const km = distanceKm(cityOf('Delhi')!, cityOf('Mumbai')!);
    expect(km).toBeGreaterThan(1100);
    expect(km).toBeLessThan(1200);
    expect(distanceKm(cityOf('Pune')!, cityOf('Pune')!)).toBe(0);
  });

  it('gives farther parcels more days', () => {
    expect([0, 120, 600, 1100, 1900, 2600].map(transitDays)).toEqual([2, 3, 4, 5, 6, 7]);
  });
});

describe('route advice', () => {
  it('says how far and how many days a parcel needs', () => {
    expect(routeAdvice('Delhi', 'Mumbai')).toMatchObject({ from: 'Delhi', to: 'Mumbai', days: 5 });
    expect(routeAdvice('Pune', 'pune')).toMatchObject({ km: 0, days: 2 });
  });

  it('has nothing to say about a city it does not know', () => {
    expect(routeAdvice('Delhi', 'Atlantis')).toBeNull();
    expect(routeAdvice('', 'Delhi')).toBeNull();
  });

  it('posts by the earlier of the route and the circle deadline', () => {
    expect(postingLead(routeAdvice('Kochi', 'Guwahati'), 3)).toBe(7);
    expect(postingLead(routeAdvice('Pune', 'Pune'), 7)).toBe(7);
    expect(postingLead(null, 4)).toBe(4);
  });
});
