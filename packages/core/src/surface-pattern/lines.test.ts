import { describe, expect, it } from 'vitest';
import { rect, type PlanePolygon } from '../covering/polygon.ts';
import { libraryHatch } from '../hatch/registry.ts';
import type { Hatch } from '../hatch/types.ts';
import { patternPitch, patternSegments } from './lines.ts';

const face = (w: number, h: number): PlanePolygon[] => [{ outer: rect(0, 0, w, h), holes: [] }];
const lib = (id: string) => libraryHatch(id) as Hatch;
const at0 = { origin: { x: 0, y: 0 }, angle: 0 };
const vertical = (s: { a: { x: number }; b: { x: number } }) => Math.abs(s.a.x - s.b.x) < 1e-6;

describe('navrh-povrchove-srafy 4.1: čáry modelové šrafy v mm skutečnosti', () => {
  it('prkna 140 svisle na líci 1400 × 2800: 9 svislých spár po 140 mm (výpočet spárořezu)', () => {
    const segs = patternSegments(face(1400, 2800), lib('hatch.prkna-140'), at0);
    const xs = segs.filter(vertical).map((s) => Math.round(s.a.x));
    expect([...new Set(xs)].sort((a, b) => a - b)).toEqual([140, 280, 420, 560, 700, 840, 980, 1120, 1260]);
  });

  it('natočení 90° otočí prkna: na téže ploše vodorovné spáry po 140 mm (vazba na třetinu posune řadu)', () => {
    const segs = patternSegments(face(1400, 2800), lib('hatch.prkna-140'), { ...at0, angle: 90 });
    const ys = segs.filter((s) => Math.abs(s.a.y - s.b.y) < 1e-6).map((s) => Math.round(s.a.y));
    const sorted = [...new Set(ys)].sort((a, b) => a - b);
    expect(sorted.length).toBe(20);
    expect(sorted.slice(1).every((y, i) => y - (sorted[i] as number) === 140)).toBe(true);
  });

  it('posun počátku posune vzor: plech falcovaný 500 s počátkem u = 250 má čáry 250, 750, 1250, 1750', () => {
    const segs = patternSegments(face(2000, 1000), lib('hatch.plech-falc-500'), {
      origin: { x: 250, y: 0 },
      angle: 0,
    });
    expect(segs.map((s) => Math.round(s.a.x)).sort((a, b) => a - b)).toEqual([250, 750, 1250, 1750]);
  });

  it('otvor v ploše přeruší čáry (okno 600 × 600 uprostřed)', () => {
    const holed: PlanePolygon[] = [
      { outer: rect(0, 0, 1400, 1400), holes: [rect(400, 400, 1000, 1000).reverse()] },
    ];
    const segs = patternSegments(holed, lib('hatch.prkna-140'), at0).filter((s) => Math.round(s.a.x) === 560);
    expect(segs).toHaveLength(2);
  });

  it('kreslicí šrafa (mm na papíře) se tu nepočítá a příliš hustý vzor na obří ploše vrátí prázdno', () => {
    expect(patternSegments(face(1000, 1000), lib('hatch.zdivo'), at0)).toEqual([]);
    expect(patternSegments(face(1e6, 1e6), lib('hatch.cihelny-obklad'), at0)).toEqual([]);
  });

  it('rozteč vzoru pro mez hustoty: cihelný obklad 71 + 10 mm, plech 500 mm', () => {
    expect(patternPitch(lib('hatch.cihelny-obklad'))).toBe(81);
    expect(patternPitch(lib('hatch.plech-falc-500'))).toBe(500);
  });
});
