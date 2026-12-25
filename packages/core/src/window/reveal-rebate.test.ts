// Zalomené ostění = ozub do stěny (Rozhodl Code 37, obrázek uživatele 2026-12-10): nálezy kontroly rozdílu –
// ozub nahoře vně i uvnitř, spodek kruhového okna, parapet v rozšířeném otvoru.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { openingCuts3d } from '../reveal/solid.ts';
import { profileOf, slicesAt } from './cut.ts';
import { fillPlace, planPoint } from './place.ts';
import { sillOutlines, sillRing, sillSideOf } from './sill.ts';

function setup(template: string) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0), { typeId: f.type('Obvodová zateplená 465') });
  const [o, t] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  const place = () => fillPlace(f.model, f.model.openings[o as string]!)!;
  const cuts = () => openingCuts3d(f.model, f.model.openings[o as string]!, f.wall(w));
  return { f, typeId: t as string, place, cuts };
}

describe('okna-dveře 11 / Rozhodl Code 37: zalomené ostění rozšíří otvor do stěny', () => {
  it('ozub nahoře vně i uvnitř: nad nadpražím jsou dva oddělené výřezy (u každého líce jeden)', () => {
    const { f, typeId, place, cuts } = setup('okno-1k');
    f.run('windowType.update', {
      typeId,
      reveals: { exterior: { kind: 'rebate', width: 40 }, interior: { kind: 'rebate', width: 40 } },
    });
    const p = place();
    expect(slicesAt(profileOf(p), p.height + 20)).toHaveLength(2);
    const above = cuts()
      .cutters(1)
      .filter((c) => c.bottom >= p.bottom + p.height - 1e-6);
    const bands = new Set(above.map((c) => c.bottom));
    expect(bands.size).toBeGreaterThan(0);
    for (const z of bands) expect(above.filter((c) => c.bottom === z)).toHaveLength(2);
  });

  it('kruhové okno: ozub nahoře nezvedne spodek otvoru (řez i 3D)', () => {
    const { f, typeId, place, cuts } = setup('okno-kulate');
    f.run('windowType.update', { typeId, reveals: { exterior: { kind: 'rebate', top: false } } });
    const low = (c: ReturnType<typeof cuts>) =>
      JSON.stringify(
        c.fillers.map((x) => x.mesh.filter((_, i) => i % 3 === 2).filter((z) => z < place().bottom + 300)),
      );
    const before = low(cuts());
    f.run('windowType.update', { typeId, reveals: { exterior: { top: true } } });
    expect(low(cuts())).toBe(before);
    // U líce je otvor ve výšce 5 mm nad spodkem otevřený (dřív ho ozub nahoře posunul nahoru).
    const p = place();
    const ys = slicesAt(profileOf(p), p.height / 2 - 390).flatMap((poly) => poly.map((q) => q.y));
    expect(Math.min(...ys)).toBeLessThan(0);
  });

  it('parapet vnější sahá do rozšířeného otvoru: přesah do stran se měří od ozubu', () => {
    const { f, typeId, place } = setup('okno-1k');
    const outer = () => sillOutlines(place()).find((s) => s.side === 'outer')!;
    const span = () =>
      Math.hypot(outer().back[1]!.x - outer().back[0]!.x, outer().back[1]!.y - outer().back[0]!.y);
    const w0 = span();
    f.run('windowType.update', { typeId, reveals: { exterior: { kind: 'rebate', width: 50 } } });
    expect(span()).toBeCloseTo(w0 + 100, 3);
  });
});

/** Šířka obrysu parapetu podél stěny (stěna po ose x) ve vzdálenosti y od osy. */
function widthAt(ring: readonly { x: number; y: number }[], y: number): number {
  const xs: number[] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    if ((a.y - y) * (b.y - y) < 0 || (Math.abs(a.y - y) < 1e-9 && Math.abs(b.y - y) > 1e-9))
      xs.push(Math.abs(b.y - a.y) < 1e-9 ? a.x : a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
  });
  return Math.max(...xs) - Math.min(...xs);
}

describe('připomínka uživatele 2026-12-10 „parapet musí mít tvar podle ostění“ (Rozhodl Code 38)', () => {
  for (const side of ['exterior', 'interior'] as const) {
    const sill = side === 'exterior' ? 'outer' : 'inner';
    it(`okna-dveře 19: šikmé ostění ${side} – parapet je lichoběžník, u líce širší o rozšíření ostění`, () => {
      const { f, typeId, place } = setup('okno-1k');
      f.run('windowType.update', { typeId, reveals: { [side]: { kind: 'splay', width: 100 } } });
      const p = place();
      const s = sillOutlines(p).find((x) => x.side === sill)!;
      const ring = sillRing(s);
      const ys = ring.map((q) => q.y);
      // Stěna po ose x: hloubka = y; rám a líc z polohy výplně.
      const frameY = s.back[0]!.y;
      const faceY = side === 'exterior' ? planPoint(p, 0, 0).y : planPoint(p, 0, p.thickness).y;
      const mid = (a: number, b: number, t: number) => a + (b - a) * t;
      const side0 = 2 * sillSideOf(p.type, sill);
      expect(widthAt(ring, mid(frameY, faceY, 0.02))).toBeCloseTo(p.width + side0 + 2 * 100 * 0.02, 0);
      expect(widthAt(ring, mid(frameY, faceY, 0.98))).toBeCloseTo(p.width + side0 + 2 * 100 * 0.98, 0);
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(Math.abs(faceY - frameY));
    });

    it(`okna-dveře 19: zalomené ostění ${side} s hloubkou ozubu – parapet v ozubu široký jako ozub, u rámu jako světlost`, () => {
      const { f, typeId, place } = setup('okno-1k');
      f.run('windowType.update', { typeId, reveals: { [side]: { kind: 'rebate', width: 50, depth: 30 } } });
      const p = place();
      const s = sillOutlines(p).find((x) => x.side === sill)!;
      const ring = sillRing(s);
      const frameY = s.back[0]!.y;
      const faceY = side === 'exterior' ? planPoint(p, 0, 0).y : planPoint(p, 0, p.thickness).y;
      const toward = Math.sign(faceY - frameY);
      const side0 = 2 * sillSideOf(p.type, sill);
      expect(widthAt(ring, frameY + toward * 2)).toBeCloseTo(p.width + side0, 0);
      expect(widthAt(ring, faceY - toward * 10)).toBeCloseTo(p.width + side0 + 100, 0);
    });
  }

  it('okna-dveře 19: rovné ostění – parapet zůstane obdélník', () => {
    const { place } = setup('okno-1k');
    for (const s of sillOutlines(place())) expect(sillRing(s)).toHaveLength(4);
  });
});
