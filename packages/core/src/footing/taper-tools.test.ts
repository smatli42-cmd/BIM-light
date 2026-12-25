// Zkosený základ v nástrojích (docs/navrh-zaklady.md, tvar části a kap. 5): kóty, přichycení, rozvinutý pas, detail,
// izolace na zkosení, zemnicí pásek a tažení šířky. Počítáno na ukázce zaklady-zkosene.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { aiClient } from '../testing/ai-client.ts';
import { footingSnapOutlines } from '../snap/outline-snap.ts';
import { footingDimEdges } from './dim-edges.ts';
import { earthStripBodies, foundation, unrolledFooting } from './index.ts';
import { loftVolume } from './loft.ts';
import { padResized, stripResized } from './resized.ts';

const N = 'navrh-zaklady zkosený tvar';
const m = buildSample(findSample('zaklady-zkosene')!, sequentialIds());
const all = foundation(m);
const strips = all.filter((s) => s.type.parts.some((p) => p.profile === 'taper') && !s.pad);
const pad = all.find((s) => s.pad)!;
const gap = (e: { start: { x: number; y: number } }, f: { start: { x: number; y: number } }) =>
  Math.hypot(e.start.x - f.start.x, e.start.y - f.start.y);

describe(`${N}: nástroje`, () => {
  it(`${N}: pas má hrany kót horní šířky 400, patka 300 × 300`, () => {
    const e = footingDimEdges(m, strips[0]!.footing.id);
    expect(gap(e[7]!, e[8]!)).toBeCloseTo(400, 3);
    expect(e[9]).toBeFalsy();
    const p = footingDimEdges(m, pad.footing.id);
    expect(gap(p[7]!, p[8]!)).toBeCloseTo(300, 3);
    expect(gap(p[9]!, p[10]!)).toBeCloseTo(300, 3);
  });

  it(`${N}: přichytit jde i k horní hraně zkosení`, () => {
    const mine = footingSnapOutlines(m, pad.footing.storeyId).filter((o) => o.ownerId === pad.footing.id);
    const widths = mine.map(
      (o) => Math.max(...o.points.map((p) => p.x)) - Math.min(...o.points.map((p) => p.x)),
    );
    expect(widths.map(Math.round)).toContain(300);
    expect(widths.map(Math.round)).toContain(700);
  });

  it(`${N}: rozvinutý pas ukazuje hranu zkosení v každém úseku`, () => {
    const north = all.find((s) => s.segments.length > 1)!;
    const u = unrolledFooting(m, north.footing.id)!;
    const main = u.parts.find((p) => p.main)!;
    const bottoms = north.segments.map((s) => s.bottom + 250);
    expect(main.slopes.map(([a]) => a.y)).toEqual(expect.arrayContaining(bottoms));
  });

  it(`${N}: izolace stojí na zkosení – bez díry i bez překryvu s betonem`, () => {
    const s = strips.find((x) => x.cover.length && x.segments.length === 1)!;
    const layer = s.cover.filter((b) => b.part === s.cover[0]!.part);
    expect(loftVolume(layer[0]!)).toBeGreaterThan(0);
    const top = Math.max(...s.bodies.filter((b) => b.top).map((b) => b.z1));
    // Zdivo 330 a horní šířka 400: izolace 124 přesahuje horní plochu o 89 mm a dosedá na zkosený bok.
    expect(Math.min(...s.cover.map((b) => b.z0))).toBeLessThan(top);
  });

  it(`${N}: těleso zemnicího pásku leží celé v betonu pasu`, () => {
    for (const s of strips) {
      const list = earthStripBodies(m, s);
      expect(list.length).toBeGreaterThan(0);
      const low = Math.min(...s.segments.map((x) => x.bottom));
      expect(Math.min(...list.map((b) => b.z0))).toBeCloseTo(low + 50, 3);
      expect(list.length).toBe(s.segments.length * 2 - 1);
    }
  });

  it(`${N}: zúžení tažením nenechá pas ani patku nahoře širší než dole`, () => {
    const t = stripResized(strips[0]!.type, 300, 360);
    expect(t.parts[1]).toMatchObject({ width: { left: 30, right: 30 }, topWidth: { left: 30, right: 30 } });
    expect(padResized(pad.type, 250, 700).parts[0]).toMatchObject({
      ...{ width: { fixed: 250 }, topWidth: { fixed: 250 } },
    });
  });

  it(`${N}: patka bez vlastní délky nahoře nesmí být delší než dole (příkaz i zkrácení)`, () => {
    const part = pad.type.parts[0]!;
    const { topLength: _l, ...plain } = part;
    const square = { ...pad.type, parts: [{ ...plain, width: { fixed: 1000 }, topWidth: { fixed: 600 } }] };
    expect(padResized(square, 1000, 500).parts[0]).toMatchObject({ length: 500, topLength: 500 });
    const ai = aiClient(m);
    const set = (typeId: string, x: object) => ai.raw('footingType.update', { typeId, parts: [x] }).error;
    const long = { ...plain, width: { fixed: 1200 }, length: 600, topWidth: { fixed: 800 } };
    expect(set(pad.type.id, long)?.message).toMatch(/nahoře širší než dole/);
    expect(set(pad.type.id, { ...long, topLength: 600 })).toBeUndefined();
    const strip = strips[0]!.type;
    expect(set(strip.id, { ...strip.parts[1]!, topWidth: { fixed: 2000 } })?.message).toMatch(/nahoře širší/);
  });
});
