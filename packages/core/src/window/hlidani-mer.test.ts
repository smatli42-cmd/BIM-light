// Míry oken a dveří, které dřív žádný test nehlídal (revize 12-29): výrobní rozměr rámu, osazení v náhledu typu,
// tloušťky těles výplně, obrysy křídel, pásy výřezu a ořez okna na úsek řezu.
import { describe, expect, it } from 'vitest';
import type { SectionFrame } from '../section/frame.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { bandLevels, profileOf } from './cut.ts';
import { frameSize } from './describe.ts';
import { viewedType, viewRings } from './outline.ts';
import { fillPlace } from './place.ts';
import { previewPlace } from './preview.ts';
import { fillPrisms } from './prisms.ts';
import { WINDOW_TEMPLATES } from './templates.ts';
import type { WindowType } from './types.ts';
import { viewBoxes } from './view-clip.ts';

function placed(template: string, change: Record<string, unknown> = {}) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(8000, 0));
  const [id = '', typeId = ''] = f.run('window.place', { wallId: w, template, offset: 2000 });
  if (Object.keys(change).length) f.run('windowType.update', { typeId, ...change });
  return { f, id, type: f.model.windowTypes[typeId]!, place: fillPlace(f.model, f.model.openings[id]!)! };
}
const span = (ns: readonly number[]) => Math.max(...ns) - Math.min(...ns);

describe('katalog okna-dveře: míry výplně', () => {
  it('okna-dveře: výrobní rozměr = otvor bez spár; dveře nemají spáru dole', () => {
    const of = (template: string) =>
      frameSize(placed(template, { width: 1000, height: 2100, joint: 15 }).type);
    expect(of('okno-1k')).toEqual({ width: 970, height: 2070 });
    expect(of('dvere-1k')).toEqual({ width: 970, height: 2085 });
  });

  it('katalog okna-dveře 6: náhled typu osadí rám stejně jako stěna – střed s posunem, od líců', () => {
    const { type } = placed('okno-1k');
    const depth = (ref: string, offset: number) =>
      previewPlace({ ...type, placement: { ref, offset } } as WindowType, false, 400).frameDepth;
    const free = 400 - type.frame.depth;
    expect([depth('center', 0), depth('center', 30)]).toEqual([free / 2, free / 2 + 30]);
    expect([depth('exterior', 40), depth('interior', 40)]).toEqual([40, free - 40]);
  });

  it.each(WINDOW_TEMPLATES.map((t) => t.key))(
    'tělesa výplně mají kladnou tloušťku a sedí v otvoru: %s',
    (key) => {
      const { place } = placed(key);
      const list = fillPrisms(place);
      for (const p of list) {
        expect(p.v1, p.role).toBeGreaterThan(p.v0);
        expect(span(p.outer.map((q) => q.x)), p.role).toBeGreaterThan(0);
      }
      const glass = list.filter((p) => p.role === 'glass');
      const mid = place.frameDepth + place.type.frame.depth / 2;
      for (const g of glass) expect((g.v0 + g.v1) / 2).toBeCloseTo(mid, 6);
    },
  );

  it('křídlo se sklem má v pohledu obrys křídla i skla, plné křídlo jen svůj obrys', () => {
    const rings = (fill: string) => {
      const { type } = placed('okno-1k');
      const grid = { ...type.grid, fill } as WindowType['grid'];
      return viewRings(viewedType({ ...type, grid }, false)).length;
    };
    expect(rings('glass') - rings('solid')).toBe(1);
  });

  it('pásy výřezu tvarovaného otvoru jdou odspodu nahoru, bez záporných a dvojitých', () => {
    for (const template of ['okno-oblouk', 'okno-kulate', 'okno-sikme'])
      for (const reveals of [
        {},
        { interior: { kind: 'splay', width: 80 } },
        { exterior: { kind: 'rebate', width: 50, depth: 60 } },
      ]) {
        const { place } = placed(template, { reveals });
        const zs = bandLevels(place, profileOf(place));
        expect(zs, template).toEqual([...new Set(zs)].sort((a, b) => a - b));
        expect(zs[0], template).toBeGreaterThanOrEqual(0);
      }
  });

  it('značky oken 1: rám u obou ostění je v půdorysu stejně široký a nepřesahuje otvor', () => {
    const { f, id, place, type } = placed('okno-1k');
    const projekt = Object.values(f.model.display.styles).find((x) => x.name === 'Projekt')!;
    f.run('view.setStyle', { viewId: f.viewId, styleId: projekt.id });
    const o = f.model.openings[id]!;
    const boxes = drawView(f.model, f.viewId).primitives.flatMap((p) =>
      p.kind === 'line' && p.source.elementId === id && p.source.role === 'rám' && p.closed ? [p.points] : [],
    );
    const xs = boxes.map((b) => b.map((q) => q.x)).sort((a, b) => Math.min(...a) - Math.min(...b));
    expect(xs.map(span)).toEqual([type.frame.width, type.frame.width]);
    expect([Math.min(...xs.flat()), Math.max(...xs.flat())]).toEqual([o.offset, o.offset + place.width]);
  });
});

describe('revize RV-34: okno v pohledu jen tam, kde ho úsek řezu vidí', () => {
  /** Lomený řez: první úsek u 0–2000 v hloubce 0, druhý 2000–5000 posunutý o 1000 dál; hloubka pohledu 3000. */
  const frame = {
    depth: 3000,
    range: null,
    parts: [
      { u0: 0, u1: 2000, d0: 0 },
      { u0: 2000, u1: 5000, d0: 1000 },
    ],
  } as unknown as SectionFrame;
  const see = (d: readonly [number, number], u: readonly [number, number] = [2500, 3500]) => {
    const line = [
      { u: u[0], d: d[0] },
      { u: u[1], d: d[1] },
    ] as const;
    return viewBoxes(frame, line, line);
  };

  it('okno za rovinou druhého úseku je vidět celé, jeho hloubka se měří od této roviny', () => {
    expect(see([1500, 1500])).toMatchObject({ boxes: [{ u0: 0, u1: 5000 }], depth: 500 });
  });

  it('okno v šikmé stěně, která rovinu úseku protíná, je vidět jen částí za rovinou', () => {
    const r = see([500, 1500]);
    // Druhý úsek vidí půlku za svou rovinou (u ≥ 3000), první úsek celé okno.
    expect(r?.boxes).toMatchObject([
      { u0: 0, u1: 2000 },
      { u0: 3000, u1: 5000 },
    ]);
    // Vzdálenější konec vlevo: vidět je levá část až po rovinu, spojená s prvním úsekem.
    expect(see([1500, 500])?.boxes).toMatchObject([{ u0: 0, u1: 3000 }]);
  });

  it('okno před rovinou obou úseků ani za hloubkou pohledu vidět není', () => {
    expect(see([-200, -100])).toBeNull();
    expect(see([4100, 4200])).toBeNull();
  });
});
