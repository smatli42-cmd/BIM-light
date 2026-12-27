// Kresba a 3D posuvných dveří (STAV-nabytek-atyp „Posuvné dveře“, příklady 5 a 6): půdorys s osami kolejí
// a šipkami bez oblouků otevírání, pohled se šipkou místo úhlopříček, otevřený 3D posun místo otočení.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { openCabinetSolids } from './open.ts';
import { cabinetSolids } from './solids.ts';
import { isSlideWing, wingIndex } from './sliding.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / posuvné dveře';

/** Šatní skříň 2000 × 2400 × 600 v bodě 0,0, čelo na y = 0 (skříň do +y), 2 křídla mezi boky. */
function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 2000, height: 2400, depth: 600, plinth: 0, shelves: 4, doors: 2 },
  });
  const cid = id as string;
  f.run('cabinet.setSliding', { cabinetId: cid, sliding: {} });
  const c = () => f.model.cabinets[cid] as Cabinet;
  return { f, id: cid, c };
}

const roles = (ps: readonly Primitive[], id: string, start: string) =>
  ps.filter((p) => p.source.elementId === id && p.source.role.startsWith(start));

describe(`${P}`, () => {
  it(`${P} 5: půdorys – dvě osy kolejí přes otvor, šipky posunu, žádný oblouk otevírání`, () => {
    const { f, id } = scene();
    const ps = drawView(f.model, f.viewId).primitives;
    expect(roles(ps, id, 'otevírání')).toHaveLength(0);
    const tracks = roles(ps, id, 'kolej');
    expect(tracks).toHaveLength(2);
    expect(roles(ps, id, 'posun').length).toBeGreaterThanOrEqual(4);
  });

  it(`${P} 5: pohled – na každém křídle vodorovná šipka (dřík + hrot), ne úhlopříčky`, () => {
    const { f, id } = scene();
    const [sid] = f.run('section.create', {
      start: vec(-500, -1000),
      end: vec(2500, -1000),
      direction: 'left',
      kind: 'elevation',
    });
    const marks = roles(drawSection(f.model, sid as string).primitives, id, 'otevírání');
    // Dvě křídla × (dřík + jeden hrot).
    expect(marks).toHaveLength(4);
    const shafts = marks.filter((m) => m.kind === 'line' && m.points.length === 2);
    expect(shafts).toHaveLength(2);
    for (const s of shafts) if (s.kind === 'line') expect(s.points[0]!.y).toBeCloseTo(s.points[1]!.y, 6);
  });

  it('fronta-nalezu-2 PD-2: hrot šipky míří ke středu skříně i při opačném směru čáry pohledu', () => {
    const { f, id } = scene();
    // Pohled na čelo zleva doprava a táž čára obráceně; vodorovná osa kresby se obrátí s ní.
    const heads = (start: number, end: number, direction: string) => {
      const [sid] = f.run('section.create', {
        ...{ start: vec(start, -1000), end: vec(end, -1000), direction, kind: 'elevation' },
      });
      const marks = roles(drawSection(f.model, sid as string).primitives, id, 'otevírání');
      return marks
        .flatMap((m) => (m.kind === 'line' && m.points.length === 3 ? [m.points] : []))
        .map((p) => ({ x: p[1]!.x, dir: Math.sign(p[1]!.x - p[0]!.x) }))
        .sort((a, b) => a.x - b.x);
    };
    for (const h of [heads(-500, 2500, 'left'), heads(2500, -500, 'right')])
      expect(h.map((x) => x.dir)).toEqual([1, -1]);
    // Zezadu křídla zakrývají záda: šipka se nekreslí, nemůže tedy mířit obráceně.
    const [back] = f.run('section.create', {
      ...{ start: vec(2500, 1500), end: vec(-500, 1500), direction: 'left', kind: 'elevation' },
    });
    const rear = drawSection(f.model, back as string).primitives;
    expect(roles(rear, id, '').length).toBeGreaterThan(0);
    expect(roles(rear, id, 'otevírání')).toEqual([]);
  });

  it(`${P} 6: otevřený 3D – přední křídlo přejede přes zadní, zadní stojí, nic se neotočí`, () => {
    const { f, c } = scene();
    const xs = (pts: readonly (readonly Vec3[])[]) => pts.flat().map((p) => p.x);
    const closed = new Map(cabinetSolids(f.model, c()).map((s) => [s.key, s.faces]));
    const open = new Map(openCabinetSolids(f.model, c()).map((s) => [s.key, s.faces]));
    const [back, front] = c()
      .boards.filter(isSlideWing)
      .sort((a, b) => wingIndex(a) - wingIndex(b));
    const k = (b: { id: string }) => `board:${b.id}`;
    expect(open.get(k(back!))).toEqual(closed.get(k(back!)));
    const dx = Math.min(...xs(open.get(k(front!))!)) - Math.min(...xs(closed.get(k(front!))!));
    expect(dx).toBeCloseTo(-(997 - 30), 6);
    const width = (f: readonly (readonly Vec3[])[]) => Math.max(...xs(f)) - Math.min(...xs(f));
    expect(width(open.get(k(front!))!)).toBeCloseTo(997, 6);
  });
});
