import { describe, expect, it } from 'vitest';
import { matchesQuery, slugify } from '../src/products/text.js';
import { fixtureProducts } from './helpers.js';

describe('slugify', () => {
  it.each([
    ["men's clothing", 'mens-clothing'],
    ['Electronics', 'electronics'],
    ['  Home & Garden ', 'home-garden'],
    ['Café', 'cafe'],
  ])('%s -> %s', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe('matchesQuery', () => {
  const jacket = fixtureProducts().find((p) => p.id === '3')!; // "Mens Cotton Jacket"

  it('is case-insensitive', () => {
    expect(matchesQuery(jacket, 'COTTON')).toBe(true);
  });

  it('requires every term to match', () => {
    expect(matchesQuery(jacket, 'cotton jacket')).toBe(true);
    expect(matchesQuery(jacket, 'cotton laptop')).toBe(false);
  });

  it('matches the description and category name too', () => {
    expect(matchesQuery(jacket, "men's")).toBe(true);
  });

  it('matches the start of words, so partial words work', () => {
    expect(matchesQuery(jacket, 'jack')).toBe(true);
    expect(matchesQuery(jacket, 'acket')).toBe(false);
  });

  it('does not match "men" inside "women"', () => {
    const results = fixtureProducts().filter((p) => matchesQuery(p, 'men'));
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((p) => p.category.slug !== 'womens-clothing')).toBe(true);
  });

  it('matches nothing for a blank query', () => {
    expect(matchesQuery(jacket, '   ')).toBe(false);
  });
});
