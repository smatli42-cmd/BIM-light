// Přitažení směru podle vzdálenosti kurzoru (docs/standard-rucni-kresleni.md 2.2, návrh 2027-01-01; přepínač webu
// smer-u-kurzoru): hrana 13,4 m v přiblížení 13,4 mm na bod obrazovky, dosah směru 4 body, přichycení 10 bodů.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { polar } from '../section/snap-math.ts';
import { resolveSectionSnap } from '../section/snap.ts';
import { resolveSnap } from './resolve.ts';
import type { SnapOptions } from './types.ts';

const T = 'standard-rucni-kresleni 2.2 / směr u dlouhých hran';
const MM = 13.4;
const from = vec(0, 0);
const near: SnapOptions = { tolerance: 10 * MM, directionReach: 4 * MM, from };
const old: SnapOptions = { tolerance: 10 * MM, from };
/** Druhý konec hrany a rohy obrysu, ze kterých vedou pomocné čáry. */
const outline = { guidePoints: [vec(0, 0), vec(0, -6000), vec(13400, -6000)] };

describe('přitažení směru', () => {
  it(`${T}: tah rohu o 500 a o 100 mm zůstane, kde byl puštěný; dosud se vrátil`, () => {
    for (const dy of [500, 100, -100, -500]) {
      const raw = vec(13400, dy);
      expect(resolveSnap([], raw, { ...old, ...outline }).point.y).toBeCloseTo(0, 6);
      const r = resolveSnap([], raw, { ...near, ...outline });
      expect(r.point.y).toBeCloseTo(dy, 0);
      expect(r.point.x).toBeCloseTo(13400, 0);
    }
  });

  it(`${T}: roh tažený z druhé strany nevrátí ani pomocná čára od druhého souseda`, () => {
    const corner = { from: vec(13400, -6000), ends: [vec(0, 0)], ...outline };
    expect(resolveSnap([], vec(13400, 100), { ...old, ...corner }).point.y).toBeCloseTo(0, 6);
    const r = resolveSnap([], vec(13400, 100), { ...near, ...corner });
    expect(r.point).toEqual({ x: 13400, y: 100 });
    // Blízko původní výšky se hrana zase srovná.
    expect(resolveSnap([], vec(13400, 40), { ...near, ...corner }).point.y).toBeCloseTo(0, 6);
  });

  it(`${T}: dlouhá stěna drží vodorovně i svisle do 4 bodů obrazovky`, () => {
    for (const off of [-50, 0, 50]) {
      expect(resolveSnap([], vec(13400, off), near)).toMatchObject({
        point: { y: 0 },
        snap: { kind: 'angle' },
      });
      expect(resolveSnap([], vec(off, 9000), near).point.x).toBeCloseTo(0, 6);
    }
    expect(resolveSnap([], vec(13400, 60), near).snap).toBeNull();
  });

  it(`${T}: po přiblížení jde kreslit jemněji`, () => {
    const close = { tolerance: 10, directionReach: 4, from };
    expect(resolveSnap([], vec(13400, 20), close).point.y).toBeCloseTo(20, 0);
    expect(resolveSnap([], vec(13400, 3), close).point.y).toBeCloseTo(0, 6);
  });

  it(`${T}: krátká čára se chová jako dosud (do 4° a pomocné čáry)`, () => {
    for (let px = 5; px <= 53; px += 4)
      for (let off = 0; off <= 14; off++) {
        const raw = vec(px * MM, off * MM);
        const o = { guidePoints: [from] };
        expect(resolveSnap([], raw, { ...near, ...o }), `${px} / ${off}`).toEqual(
          resolveSnap([], raw, { ...old, ...o }),
        );
      }
  });

  it(`${T}: pomocná čára od jiného rohu má dál dosah přichycení`, () => {
    const r = resolveSnap([], vec(13400, 380), { ...near, guidePoints: [vec(5000, 300)] });
    expect(r).toMatchObject({ point: { y: 300 }, snap: { kind: 'guide' } });
  });

  it(`${T}: Shift drží 0° / 90° a Alt vypne, beze změny`, () => {
    expect(resolveSnap([], vec(13400, 900), { ...near, orthoOnly: true }).point.y).toBeCloseTo(0, 6);
    expect(resolveSnap([], vec(13400, 3), { ...near, disabled: true }).point.y).toBe(3);
    // Tah po svislé hraně se Shiftem: srovnání s druhým sousedem má dál dosah 10 bodů.
    const up = { ...outline, from: vec(13400, -6000), ends: [vec(0, 0)], orthoOnly: true };
    expect(resolveSnap([], vec(13400, 100), { ...near, ...up })).toEqual(
      resolveSnap([], vec(13400, 100), { ...old, ...up }),
    );
  });

  it(`${T}: zámek na čáře platí jen s přitaženým směrem`, () => {
    const line = { kind: 'line' as const, start: vec(13400, -3000), end: vec(13400, 3000) };
    const drafts = [{ ownerId: 'L', segments: [line], points: [line.start, line.end], centers: [] }];
    const at = (y: number) => resolveSnap([], vec(13390, y), { ...near, drafts }).point.y;
    expect(at(40)).toBeCloseTo(0, 6);
    expect(Math.abs(at(300) - 300)).toBeLessThan(15);
  });

  it(`${T}: řez a pohled podle stejného pravidla`, () => {
    expect(polar(vec(13400, 500), from, 15)?.point.y).toBeCloseTo(0, 6);
    expect(polar(vec(13400, 500), from, 15, 4 * MM)).toBeNull();
    const o = { from, angleStep: 15, directionReach: 4 * MM };
    expect(resolveSectionSnap([], vec(13400, 100), 134, o).point.y).toBe(100);
    expect(resolveSectionSnap([], vec(13400, 50), 134, o).point.y).toBeCloseTo(0, 6);
    expect(resolveSectionSnap([], vec(13400, 500), 134, { ...o, ortho: true }).point.y).toBe(0);
  });
});
