// Zalomené ostění = ozub do stěny (Rozhodl Code 37, obrázek uživatele 2026-12-10): nálezy kontroly rozdílu –
// ozub nahoře vně i uvnitř, spodek kruhového okna, parapet v rozšířeném otvoru.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { fillCutters, profileOf, slicesAt } from './cut.ts';
import { fillCuts3d } from './cut-3d.ts';
import { fillPlace } from './place.ts';
import { sillOutlines } from './sill.ts';

function setup(template: string) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0), { typeId: f.type('Obvodová zateplená 465') });
  const [o, t] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  const place = () => fillPlace(f.model, f.model.openings[o as string]!)!;
  return { f, typeId: t as string, place, op: () => f.model.openings[o as string]! };
}

describe('okna-dveře 11 / Rozhodl Code 37: zalomené ostění rozšíří otvor do stěny', () => {
  it('ozub nahoře vně i uvnitř: nad nadpražím jsou dva oddělené výřezy (u každého líce jeden)', () => {
    const { f, typeId, place, op } = setup('okno-1k');
    f.run('windowType.update', {
      typeId,
      reveals: { exterior: { kind: 'rebate', width: 40 }, interior: { kind: 'rebate', width: 40 } },
    });
    const p = place();
    expect(slicesAt(profileOf(p), p.height + 20)).toHaveLength(2);
    const above = fillCutters(f.model, op())!.filter((c) => c.bottom >= p.bottom + p.height - 1e-6);
    const bands = new Set(above.map((c) => c.bottom));
    expect(bands.size).toBeGreaterThan(0);
    for (const z of bands) expect(above.filter((c) => c.bottom === z)).toHaveLength(2);
  });

  it('kruhové okno: ozub nahoře nezvedne spodek otvoru (řez i 3D)', () => {
    const { f, typeId, place, op } = setup('okno-kulate');
    f.run('windowType.update', { typeId, reveals: { exterior: { kind: 'rebate', top: false } } });
    const low = (c: ReturnType<typeof fillCuts3d>) =>
      JSON.stringify(
        c!.fillers.map((x) => x.mesh.filter((_, i) => i % 3 === 2).filter((z) => z < place().bottom + 300)),
      );
    const before = low(fillCuts3d(f.model, op()));
    f.run('windowType.update', { typeId, reveals: { exterior: { top: true } } });
    expect(low(fillCuts3d(f.model, op()))).toBe(before);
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
