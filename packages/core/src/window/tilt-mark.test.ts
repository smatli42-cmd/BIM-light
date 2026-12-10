// Připomínka uživatele 2026-12-10 (obrázek): v půdorysné značce i vyklápění – čárkovaný obdélník; značky
// otevírání v pohledu zevnitř i zvenku jemnou čárkovanou (Rozhodl Code 39, 40).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { fillPlace, planPoint } from './place.ts';
import { SWING_ANGLE } from './plan-symbol.ts';

const K = 'připomínka uživatele 2026-12-10';

function setup(template = 'okno-1k') {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0));
  const [o, t] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  const id = o as string;
  const projekt = Object.values(f.model.display.styles).find((x) => x.name === 'Projekt')!;
  f.run('view.setStyle', { viewId: f.viewId, styleId: projekt.id });
  const prims = () => drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === id);
  const place = () => fillPlace(f.model, f.model.openings[id]!)!;
  return { f, id, typeId: t as string, prims, place };
}

const lines = (ps: readonly Primitive[], role: string) =>
  ps.flatMap((p) => (p.kind === 'line' && p.source.role === role ? [p] : []));
const near = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;

describe(`${K}: vyklápění v půdorysné značce okna (Rozhodl Code 39)`, () => {
  it(`${K} 1: otvíravě-sklopné – otevírání z boku i čárkovaný obdélník vyklopení od líce křídla`, () => {
    const { prims, place } = setup('okno-1k');
    const ps = prims();
    expect(lines(ps, 'otevírání')).toHaveLength(1);
    const [r] = lines(ps, 'vyklápění');
    expect(r).toBeDefined();
    expect(r!.closed).toBe(true);
    expect(r!.stroke.lineType).toBe('dashed-fine');
    const p = place();
    const sv1 = p.frameDepth + 25 + 50;
    const w = p.width - 50;
    const depth = w * Math.sin(SWING_ANGLE);
    for (const [x, v] of [
      [25, sv1],
      [p.width - 25, sv1],
      [p.width - 25, sv1 + depth],
      [25, sv1 + depth],
    ] as const)
      expect(
        r!.points.some((q) => near(q, planPoint(p, x, v))),
        `${x}, ${v}`,
      ).toBe(true);
  });

  it(`${K} 1: jen sklopné – obdélník bez otevírání z boku; jen otvíravé – bez obdélníku`, () => {
    const { f, typeId, prims } = setup('okno-1k');
    f.run('windowType.setPanel', { typeId, path: [], op: 'tilt' });
    expect(lines(prims(), 'vyklápění')).toHaveLength(1);
    expect(lines(prims(), 'otevírání')).toHaveLength(0);
    f.run('windowType.setPanel', { typeId, path: [], op: 'turn' });
    expect(lines(prims(), 'vyklápění')).toHaveLength(0);
    expect(lines(prims(), 'otevírání')).toHaveLength(1);
  });

  it(`${K} 1: hloubka vyklopení jde nastavit ve stylu (volba položky window.planTilt), skrytá se nekreslí`, () => {
    const { f, prims, place } = setup('okno-1k');
    f.run('display.setItems', {
      viewId: f.viewId,
      items: { 'window.planTilt': { options: { depth: 150 } } },
    });
    const p = place();
    const sv1 = p.frameDepth + 25 + 50;
    const r = lines(prims(), 'vyklápění')[0]!;
    expect(r.points.some((q) => near(q, planPoint(p, 25, sv1 + 150)))).toBe(true);
    f.run('display.setItems', { viewId: f.viewId, items: { 'window.planTilt': { visible: false } } });
    expect(lines(prims(), 'vyklápění')).toHaveLength(0);
  });
});

describe(`${K}: značky otevírání v pohledu zevnitř i zvenku jemnou čárkovanou (Rozhodl Code 40)`, () => {
  it(`${K} 2: pohled z obou stran stěny – všechny čáry otevírání drobně čárkované`, () => {
    const { f, id } = setup('okno-1k');
    const types = new Set<string>();
    let sides = 0;
    for (const y of [-3000, 3000])
      for (const [a, b] of [
        [vec(-1000, y), vec(7000, y)],
        [vec(7000, y), vec(-1000, y)],
      ] as const) {
        const [s] = f.run('section.create', { start: a, end: b });
        const ps = lines(
          drawSection(f.model, s as string).primitives.filter((p) => p.source.elementId === id),
          'otvírání',
        );
        if (ps.length) sides++;
        for (const p of ps) types.add(p.stroke.lineType);
      }
    expect(sides).toBeGreaterThanOrEqual(2);
    expect([...types]).toEqual(['dashed-fine']);
  });
});
