// Revize 2026-12-24, zábradlí: opravy, které mění kresbu (docs/revize/2026-12-24-schodiste-zaklady-situace.md).
import { describe, expect, it } from 'vitest';
import { allRailings } from './geometry.ts';
import { house } from '../stair/test-house.ts';

describe('revize 2026-12-24 (RS-12, RS-18): zábradlí na schodišti', () => {
  it('vřetenové přes jednu otáčku (450°): sloupky mají výšku zábradlí', () => {
    const e = house();
    e.preset('spiral', { sweep: 450, railings: 'right' });
    const lengths = e.posts().map((p) => Math.round(p.length));
    expect(lengths.length).toBeLessThan(20);
    expect(Math.max(...lengths)).toBeLessThan(1200);
    expect(Math.min(...lengths)).toBeGreaterThan(700);
  });

  it.each(['right', 'left'])(
    'přes jednu otáčku, strana %s: každé natočení má sloupky stejně vysoké',
    (side) => {
      for (const shape of ['spiral', 'curved'])
        for (let sweep = 370; sweep <= 700; sweep += 15) {
          const e = house();
          e.preset(shape, { sweep, railings: side });
          const lengths = e.posts().map((p) => p.length);
          const off = lengths.filter((l) => l < 800 || l > 1100);
          expect([shape, sweep, off, lengths.length < 25]).toEqual([shape, sweep, [], true]);
        }
    },
  );

  it('přímé s podestou: levé a pravé zábradlí mají stejnou délku i zalomení', () => {
    const e = house();
    e.preset('straight-landing', { railings: 'both', footprintFrom: 'zones' });
    const [a, b] = allRailings(e.model()).map((r) => e.rail(r.id));
    expect(a!.path.map((p) => [Math.round(p.x), Math.round(p.z)])).toEqual(
      b!.path.map((p) => [Math.round(p.x), Math.round(p.z)]),
    );
  });
});
