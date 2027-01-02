// Výšková kóta na vrstvu střechy až po její nakreslený konec (nález z praxe 2. 1. 2027). Dům je vymyšlený.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { roofLines } from '../section-dim/roof-lines.ts';
import { lineZ } from '../section-dim/line.ts';
import { roofFixture, type RoofFixture } from '../testing/layer-dims-fixture.ts';
import { levelTargetPick, levelTargets, levelTargetU, levelZ } from './index.ts';

const N = 'nález z praxe 2027-01-02 / výšková kóta na konci střechy';

/** Kóta vložená příkazem v místě `u`; vrací její výšku. */
function levelAt(f: RoofFixture, sectionId: Id, elementId: Id, boundary: number, u: number): number | null {
  const ref = { kind: 'layer' as const, elementId, boundary };
  f.run('levelDim.create', { sectionId, ref, at: u });
  return levelZ(f.model, ref, { s: f.model.sections[sectionId]!, u });
}

const cutLines = (f: RoofFixture, sectionId: Id, id: Id) =>
  roofLines(f.model, f.model.sections[sectionId]!).filter((l) => l.elementId === id && !l.seen);

describe(N, () => {
  for (const eaveCut of ['perpendicular', 'vertical', 'horizontal'])
    it(`${N}: okap řezaný ${eaveCut} – každá nakreslená hranice má výšku od kraje ke kraji`, () => {
      const f = roofFixture();
      f.run('roof.update', { roofIds: [f.roof], eaveCut, overhang: 500 });
      const lines = cutLines(f, f.sec, f.roof);
      expect(lines.length).toBeGreaterThan(4);
      for (const l of lines)
        for (const u of [l.a.x + 0.5, (l.a.x + l.b.x) / 2, l.b.x - 0.5])
          expect(levelAt(f, f.sec, f.roof, l.boundary, u)).toBeCloseTo(lineZ(l, u), 0);
    });

  it(`${N}: klik na horní hranu okapu, i kousek vedle, vezme konec krytiny`, () => {
    const f = roofFixture();
    f.run('roof.update', { roofIds: [f.roof], eaveCut: 'perpendicular', overhang: 500 });
    const [top] = cutLines(f, f.sec, f.roof).filter((l) => l.boundary === 0 && l.a.y < l.b.y);
    const t = levelTargetPick(levelTargets(f.model, f.sec), top!.a.x - 4, top!.a.y - 2, 12);
    expect(t?.ref).toEqual({ kind: 'layer', elementId: f.roof, boundary: 0 });
    const at = levelTargetU(t!, top!.a.x - 4);
    expect(at - top!.a.x).toBeLessThan(1);
    expect(t!.zAt!(at)).toBeCloseTo(top!.a.y, -1);
  });

  it(`${N}: střecha pultového vikýře má výšku až k napojení na hlavní střechu`, () => {
    const f = roofFixture();
    f.run('dormer.create', {
      ...{
        roofId: f.roof,
        edge: 0,
        along: 5000,
        front: 'facade',
        eaveDistance: 0,
        roofTo: 'slope',
        slope: 10,
      },
      ...{ width: 2400, frontHeight: 2300, overhangFront: 300, overhangSide: 150 },
    });
    const roof = Object.values(f.model.elements).find((e) => e.category === 'roof' && e.id !== f.roof)!;
    const lines = cutLines(f, f.sec, roof.id);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines)
      for (const u of [l.a.x + 0.5, l.b.x - 0.5])
        expect(levelAt(f, f.sec, roof.id, l.boundary, u), `${l.boundary} v ${u}`).toBeCloseTo(lineZ(l, u), 0);
  });
});
