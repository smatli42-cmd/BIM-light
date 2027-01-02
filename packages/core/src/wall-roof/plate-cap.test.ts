// Volný konec zdi u pozednice (nález z vydání 6, 1. 1. 2027): čelo vikýře připojené ke střeše nechávalo ve 3D na boku nad
// zdivem odkrytou vatu a konec pozednice. Obklad zahnutý přes čelo zdi je má zakrýt až pod střechu. Míry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { fixture } from '../testing/fixture.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { wallLayerPrisms, plateFillPrisms } from './attach.ts';
import { zAt } from './underside.ts';

const N = 'nález z vydání 6 / volný konec zdi u pozednice';
const LEN = 5000;

/** Samostatná zeď pod okapem sedlové střechy, oba konce volné; pozednice v ose zdiva končí `inset` před konci. */
function front(inset: number, type = 'Obvodová zateplená 465') {
  const f = fixture();
  const wallId = f.line(vec(0, 0), vec(LEN, 0), {
    typeId: f.type(type),
    height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 1000 } },
  }) as Id;
  const g = wallGeometry(f.model, f.wall(wallId));
  const core = g.layers.find((l) => l.span.layer.function === 'core')!;
  const ys = core.polygons.flat().map((p) => p.y);
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  // Vnější strana (izolace) je na vyšším y, tam střecha klesá.
  const [roofId] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 20, refOffset: 1200 },
    rect: { a: vec(0, y1 - 4000), b: vec(LEN, y1) },
  });
  f.run('wall.attachRoof', { wallIds: [wallId], roofId });
  const [typeId] = f.run('beamType.create', { width: 140, height: 140 });
  const y = (y0 + y1) / 2;
  f.run('beam.create', {
    ...{ storeyId: f.storeyId, typeId, role: 'wallplate', vAlign: 'top' },
    ...{ start: { x: inset, y, z: 1200 }, end: { x: LEN - inset, y, z: 1200 } },
  });
  const w = f.wall(wallId);
  const over = (ps: readonly { polygon: readonly Vec2[]; bottom: number; top: never }[], q: Vec2) =>
    ps.filter((p) => pointInPolygon(q, p.polygon)).map((p) => [p.bottom, zAt(p.top, q)] as const);
  /** Nejvyšší bod povrchové vrstvy a výplně v místě půdorysu. */
  const at = (q: Vec2) => {
    const geom = wallGeometry(f.model, w);
    const layers = geom.layers.flatMap((l) =>
      over((wallLayerPrisms(f.model, w, l.polygons, 0, 1000) ?? []) as never, q).map(
        ([, top]) => [l.span.layer.function, top] as const,
      ),
    );
    const fill = over(plateFillPrisms(f.model, w, core.polygons, 0, 1000) as never, q);
    const all = over(plateFillPrisms(f.model, w, geom.outlines, 0, 1000) as never, q);
    return { finish: Math.max(0, ...layers.filter(([k]) => k === 'finish').map(([, z]) => z)), fill, all };
  };
  return { f, w, y, y0, y1, at };
}

describe(N, () => {
  it.each([5, LEN - 5])(`${N}: omítka na čele zdi (x = %i) jde až pod střechu, výplň je až za ní`, (x) => {
    const { at, y0, y1, y } = front(15);
    const inner = x < LEN / 2 ? 30 : LEN - 30;
    for (const q of [y0 + 30, y, y1 - 30]) {
      const fill = at(vec(inner, q === y ? y0 + 30 : q)).fill;
      expect(fill).toHaveLength(1);
      const end = at(vec(x, q));
      // Spodek krokví: 1 200 u vnějšího líce zdiva, dovnitř stoupá 20°.
      expect(end.finish).toBeCloseTo(1200 + (y1 - q) * Math.tan((20 * Math.PI) / 180), 0);
      expect(end.all).toEqual([]);
    }
  });

  it(`${N}: uprostřed zdi se nic nemění, omítka na líci končí jako dřív`, () => {
    const { at, y, y0 } = front(15);
    expect(at(vec(2500, y0 + 30)).fill).toHaveLength(1);
    expect(at(vec(2500, y)).finish).toBe(0);
  });

  it(`${N}: pozednice vytažená skrz omítku má kolem sebe otvor jen ve svém průřezu`, () => {
    const { at, y, y1 } = front(0);
    expect(at(vec(5, y)).finish).toBeCloseTo(1200 + (y1 - y) * Math.tan((20 * Math.PI) / 180), 0);
  });

  it(`${N}: zeď bez omítky a obkladu zůstane beze změny`, () => {
    const { at, y0 } = front(0, 'Zdivo 300');
    expect(at(vec(5, y0 + 30)).finish).toBe(0);
    expect(at(vec(5, y0 + 30)).fill).toHaveLength(1);
  });

  it.each(['Nosná zeď 330', 'Příčka 150', 'SDK příčka 100'])(
    `zkouška novinek 2027-01-02 / čelo na obou koncích a jiná skladba: %s`,
    (type) => {
      const { at, y0, y1, y } = front(15, type);
      for (const q of [vec(4, y0 + 20), vec(4, y), vec(LEN - 4, y), vec(LEN - 4, y1 - 20)]) {
        expect(at(q).finish).toBeCloseTo(1200 + (y1 - q.y) * Math.tan((20 * Math.PI) / 180), 0);
        expect(at(q).all).toEqual([]);
      }
    },
  );

  it(`${N}: objem vrstev ve výkazu sedí s objemem zdi a 3D má všechny díly`, () => {
    const { f, w } = front(15);
    const q = wallQuantities(f.model, w, 0);
    expect(q.layers.reduce((s, l) => s + l.volume, 0)).toBeCloseTo(q.volume, 6);
    expect(wallSolids(f.model, w)).toHaveLength(4);
  });
});
