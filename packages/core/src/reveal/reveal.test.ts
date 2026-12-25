// Ostění O1 (navrh-nastaveni-zobrazeni, řádek „Ostění – návaznost vrstev“, rozhodnutí 14): které vrstvy se zalomí,
// jejich míry ve všech kresbách z jednoho výpočtu a plochy podle ručního výpočtu.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { sectionFrame } from '../section/frame.ts';
import { wallCut } from '../section/cut.ts';
import { wallProjection } from '../section/projection.ts';
import type { Section } from '../section/types.ts';
import { wallRevealSolids } from '../solids-3d/reveal-solids.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { shapeArea } from '../solids-3d/slice.ts';
import { fixture } from '../testing/fixture.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import { fillPlace } from '../window/place.ts';
import { revealAreas } from './area.ts';
import { openingInView } from './view.ts';

const [W, H] = [1000, 1500];
/** Omítka 15, zdivo 300, EPS 150, vnější omítka 10; rám 70 mm za lícem zdiva (hloubka 230 od vnějšího líce). */
function setup(o: { template?: string } = {}) {
  const f = fixture();
  const known = f.model.wallTypes[f.type('Obvodová zateplená 465')]!.bands[0]!.layers;
  const mat = (i: number) => known[i]!.materialId;
  const layer = (materialId: string, thickness: number, fn: string) => ({
    materialId,
    thickness,
    function: fn,
  });
  const [typeId] = f.run('wallType.create', {
    name: 'Zkouška ostění',
    layers: [
      layer(mat(0), 15, 'finish'),
      layer(mat(1), 300, 'core'),
      layer(mat(2), 150, 'insulation'),
      layer(mat(0), 10, 'finish'),
    ],
  });
  const w = f.line(vec(0, 0), vec(6000, 0), { typeId });
  const area = (polys: readonly (readonly Vec2[])[]) =>
    polys.reduce((s, p) => s + polygonsArea([{ outer: p, holes: [] }]), 0);
  const plan = (i: number) => area(wallGeometry(f.model, f.wall(w), 1500).layers[i]!.polygons);
  // Plná stěna bez otvoru (na volných koncích se povrchy zalomí taky).
  const full = [0, 1, 2, 3].map(plan);
  const [id, t] = f.run('window.place', { wallId: w, template: o.template ?? 'okno-1k', offset: 2500 });
  f.run('windowType.update', { typeId: t, width: W, height: H, placement: { ref: 'core', offset: 70 } });
  const op = () => f.model.openings[id!]!;
  if (fillPlace(f.model, op())!.frameDepth !== 230 || !outsideIsInsulation(f, op))
    f.run('opening.flipFill', { openingIds: [id], side: true });
  return {
    f,
    w,
    id: id!,
    t: t!,
    op,
    typeId: typeId!,
    place: () => fillPlace(f.model, op())!,
    /** O kolik otvor zmenší plochu vrstvy v půdorysu. */
    hole: (i: number) => full[i]! - plan(i),
    length: (i: number) => full[i]! / [15, 300, 150, 10][i]!,
  };
}

type F = ReturnType<typeof fixture>;
const outsideIsInsulation = (f: F, op: () => F['model']['openings'][string]) => {
  const p = fillPlace(f.model, op())!;
  const l = wallGeometry(f.model, f.wall(op().hostId), 1000).section.layers;
  return Math.min(Math.abs(l[3]!.from - p.vExt), Math.abs(l[3]!.to - p.vExt)) < 1e-6;
};

/** Řez středem okna kolmo ke stěně: plocha vrstvy `i` v otvoru (nadpraží) a pod ním. */
function inSection(s: ReturnType<typeof setup>, i: number) {
  const x = s.op().offset + W / 2;
  const cut = { kind: 'section', points: [vec(x, -2000), vec(x, 2000)], depth: null } as unknown as Section;
  const pieces = wallCut(s.f.model, s.f.wall(s.w), sectionFrame(cut), null).filter((p) => p.layer === i);
  return pieces.reduce((sum, p) => sum + polygonsArea(p.shapes), 0);
}

const wallHeightOf = (s: ReturnType<typeof setup>) => {
  const g = wallCut(
    s.f.model,
    s.f.wall(s.w),
    sectionFrame({
      kind: 'section',
      points: [vec(100, -2000), vec(100, 2000)],
      depth: null,
    } as unknown as Section),
    null,
  );
  const zs = g.flatMap((p) => p.shapes.flatMap((x) => x.outer.map((q) => q.y)));
  return Math.max(...zs) - Math.min(...zs);
};

/** Objem sítě trojúhelníků. */
function meshVolume(m: readonly number[]): number {
  let v = 0;
  for (let i = 0; i + 8 < m.length; i += 9) {
    const [a, b, c, d, e, f, g, h, k] = m.slice(i, i + 9) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    v += a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
  }
  return v / 6;
}

/** Objem vrstvy `materialId` ve 3D (mm³). */
function volume(s: ReturnType<typeof setup>, i: number): number {
  const mat = s.f.model.wallTypes[s.typeId]!.bands[0]!.layers[i]!.materialId;
  return wallSolids(s.f.model, s.f.wall(s.w))
    .filter((x) => x.materialId === mat)
    .reduce(
      (sum, x) =>
        sum +
        (x.mesh ? meshVolume(x.mesh) : x.slabs.reduce((a, b) => a + shapeArea(b.shape) * (b.z1 - b.z0), 0)),
      0,
    );
}

describe('ostění O1: vrstvy stěny v ostění otvoru', () => {
  it('navrh-nastaveni-zobrazeni / ostění: výchozí – povrchy a vnější izolace se zalomí k rámu, jádro ne', () => {
    const s = setup();
    const rows = revealAreas(s.f.model, s.op());
    expect(s.place().frameDepth).toBe(230);
    expect(rows.map((r) => [r.layer, r.kind, r.side, r.thickness])).toEqual(
      expect.arrayContaining([
        [0, 'finish', 'interior', 15],
        [2, 'insulation', 'exterior', 30],
        [3, 'finish', 'exterior', 10],
      ]),
    );
    expect(rows).toHaveLength(3);
  });

  it('navrh-nastaveni-zobrazeni / ostění: půdorys, řez i 3D dají stejné míry (obdélníkové okno)', () => {
    const s = setup();
    const d = 230;
    const inner = 475 - d - s.place().type.frame.depth;
    // Půdorys: EPS na každé straně o 30 mm dovnitř a pás 30 mm od zdiva k rámu; omítka na ní.
    expect(s.hole(2)).toBeCloseTo((W - 60) * 150 - 2 * 30 * (d - 160), 0);
    expect(s.hole(3)).toBeCloseTo((W - 80) * 10 - 2 * 10 * (d - 10), 0);
    expect(s.hole(0)).toBeCloseTo((W - 30) * 15 - 2 * 15 * (inner - 15), 0);
    // Řez: totéž jen v nadpraží (dole je parapet).
    const h = wallHeightOf(s);
    expect(inSection(s, 2)).toBeCloseTo((h - H + 30) * 150 + 30 * (d - 160), 0);
    expect(inSection(s, 3)).toBeCloseTo((h - H + 40) * 10 + 10 * (d - 10), 0);
    expect(inSection(s, 0)).toBeCloseTo((h - H + 15) * 15 + 15 * (inner - 15), 0);
    // 3D: vrstva po výšce stěny bez otvoru + prstenec k rámu.
    const ring = (a: number, b: number) => (W - 2 * a) * (H - a) - (W - 2 * b) * (H - b);
    expect(volume(s, 2) / 1e6).toBeCloseTo(
      ((s.length(2) * h - (W - 60) * (H - 30)) * 150 + ring(0, 30) * (d - 160)) / 1e6,
      1,
    );
  });

  it('navrh-nastaveni-zobrazeni / ostění: parapet bez desky – omítka se zalomí i dole', () => {
    const s = setup();
    const h = wallHeightOf(s);
    const before = inSection(s, 3);
    s.f.run('windowType.update', { typeId: s.t, sills: { outer: { on: false } } });
    expect(inSection(s, 3) - before).toBeCloseTo(10 * 230, 0);
    expect(h).toBeGreaterThan(H);
  });

  it('navrh-nastaveni-zobrazeni / ostění: obloukové okno – prstenec omítky ve 3D a plocha po ručním výpočtu', () => {
    const s = setup({ template: 'okno-oblouk' });
    const depth = 475 - s.place().frameDepth - s.place().type.frame.depth;
    // Ručně: dva svislé boky a půlkruh z 24 úseček × hloubka od líce k rámu.
    const straight = 2 * (H - W / 2);
    const arc = 24 * 2 * (W / 2) * Math.sin(Math.PI / 48);
    const row = (i: number) => revealAreas(s.f.model, s.op()).find((r) => r.layer === i)!;
    expect(row(0).area).toBeCloseTo((straight + arc) * depth, 0);
    expect(row(3).area).toBeCloseTo((straight + arc) * 230, 0);
    // Objem zateplení ve 3D: vrstva bez zmenšeného otvoru + prstenec 30 mm od zdiva k rámu.
    const clear = (d: number) => {
      const r = W / 2 - d / Math.cos(Math.PI / 48);
      return (W - 2 * d) * (H - W / 2) + 12 * r * r * Math.sin(Math.PI / 24);
    };
    const eps = (s.length(2) * wallHeightOf(s) - clear(30)) * 150 + (clear(0) - clear(30)) * 70;
    expect(volume(s, 2) / 1e6).toBeCloseTo(eps / 1e6, 1);
    // Zalomení je i v půdorysu (dřív jen u obdélníku): stejné jako u obdélníkového okna.
    expect(s.hole(3)).toBeCloseTo((W - 80) * 10 - 2 * 10 * 220, 0);
    // V pohledu je díra menší o 40 mm vrstev na každou stranu.
    const cut = {
      kind: 'elevation',
      points: [vec(0, 3000), vec(6000, 3000)],
      depth: null,
    } as unknown as Section;
    const frames = [sectionFrame(cut), sectionFrame({ ...cut, points: [...cut.points].reverse() })];
    const shapes = frames.flatMap((f) => wallProjection(s.f.model, s.f.wall(s.w), f, null)?.shapes ?? []);
    const hole = shapes.flatMap((x) => x.holes)[0]!;
    const xs = hole.map((q) => q.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(W - 80, 3);
  });

  it('navrh-nastaveni-zobrazeni / ostění: ozub – omítka obalí i čelo ozubu', () => {
    const s = setup();
    s.f.run('windowType.update', {
      typeId: s.t,
      reveals: { exterior: { kind: 'rebate', width: 60, depth: 100 } },
    });
    const outer = revealAreas(s.f.model, s.op()).find((r) => r.layer === 3)!;
    // Ručně: u líce 100 mm po větším obvodu, čelo ozubu 60 mm, zbytek k rámu po světlosti.
    const wide = 2 * (H + 60) + W + 120;
    const face = (W + 120) * (H + 60) - W * H;
    expect(outer.area).toBeCloseTo(wide * 100 + face + (2 * H + W) * 130, 0);
    const k = revealAreas(s.f.model, s.op());
    expect(k.map((r) => r.layer).sort()).toEqual([0, 2, 3]);
  });

  it('navrh-nastaveni-zobrazeni / ostění: příznak vrstvy – jádro nebo vnitřní izolace na přání, povrch jde vypnout', () => {
    const s = setup();
    const set = (layerIndex: number, reveal: string) =>
      s.f.run('wallType.updateLayer', { typeId: s.typeId, layerIndex, reveal });
    set(3, 'stop');
    expect(revealAreas(s.f.model, s.op()).map((r) => r.layer)).not.toContain(3);
    // Nezalomená omítka končí na zateplení, do ostění k rámu nejde.
    expect(s.hole(3)).toBeCloseTo((W - 60) * 10, 0);
    set(3, 'auto');
    expect(revealAreas(s.f.model, s.op()).map((r) => r.layer)).toContain(3);
    expect((s.f.model.wallTypes[s.typeId]!.bands[0]!.layers[3] as WallLayer).reveal).toBeUndefined();
  });

  it('navrh-nastaveni-zobrazeni / ostění: napojení a tloušťka zateplení – typ a přepis u otvoru (null / type = typ)', () => {
    const s = setup();
    const at = () => revealAreas(s.f.model, s.op());
    const of = (side: string) =>
      at()
        .filter((r) => r.side === side)
        .map((r) => r.layer)
        .sort();
    s.f.run('windowType.update', { typeId: s.t, revealWrap: { exterior: 'none' }, insulationReveal: 50 });
    expect([of('exterior'), of('interior')]).toEqual([[], [0]]);
    expect(s.hole(2)).toBeCloseTo(W * 150, 0);
    s.f.run('opening.setReveal', { openingIds: [s.id], exterior: 'wall', interior: 'none' });
    expect([of('exterior'), of('interior')]).toEqual([[2, 3], []]);
    expect(at().find((r) => r.layer === 2)!.thickness).toBe(50);
    s.f.run('opening.setReveal', { openingIds: [s.id], insulation: 80 });
    expect(at().find((r) => r.layer === 2)!.thickness).toBe(80);
    s.f.run('opening.setReveal', {
      openingIds: [s.id],
      insulation: null,
      exterior: 'type',
      interior: 'type',
    });
    expect(s.op().fill).not.toHaveProperty('revealWrap');
    expect(s.op().fill).not.toHaveProperty('insulationReveal');
    expect([of('exterior'), of('interior')]).toEqual([[], [0]]);
  });

  it('navrh-nastaveni-zobrazeni / ostění: dveře – omítka po stranách a nahoře, ne v podlaze', () => {
    const s = setup({ template: 'dvere-1k' });
    s.f.run('opening.update', { openingIds: [s.id], sill: 0 });
    const row = revealAreas(s.f.model, s.op()).find((r) => r.layer === 0)!;
    const depth = 475 - s.place().frameDepth - s.place().type.frame.depth;
    expect(row.area).toBeCloseTo((2 * s.op().height + s.op().width) * depth, 0);
  });

  it('navrh-nastaveni-zobrazeni / ostění: sokl – okno přes hranici pásu má v ostění vrstvy svého pásu', () => {
    const s = setup();
    // Sokl do výšky 1500 (okno od 900 do 2400): izolace 100 mm bez omítky v ostění.
    s.f.run('wallType.addBand', { typeId: s.typeId, height: 1500 });
    s.f.run('wallType.updateLayer', { typeId: s.typeId, bandIndex: 0, layerIndex: 3, reveal: 'stop' });
    s.f.run('wallType.setBand', { typeId: s.typeId, bandIndex: 0, recess: 50 });
    const low = 1500 - s.op().sill;
    expect(low).toBe(600);
    const rows = revealAreas(s.f.model, s.op());
    const row = (band: number, layer: number) => rows.find((r) => r.band === band && r.layer === layer);
    // Sokl: omítka vně jen v horním pásu; zateplení v obou, boky po výšce pásu.
    expect(row(0, 3)).toBeUndefined();
    expect(row(1, 3)!.area).toBeCloseTo((2 * (H - low) + W) * 230, 0);
    expect(row(0, 0)!.area + row(1, 0)!.area).toBeCloseTo(
      (2 * H + W) * (475 - 230 - s.place().type.frame.depth),
      0,
    );
    expect(row(0, 2)!.area).toBeCloseTo(2 * low * row(0, 2)!.depth, 0);
    // 3D: žádné těleso omítky v ostění pod hranicí pásu, zateplení tam je.
    const wraps = wallRevealSolids(s.f.model, s.f.wall(s.w));
    const zs = (mesh: readonly number[]) => mesh.filter((_, i) => i % 3 === 2);
    const eps = wraps.filter((x) => x.kind === 'insulation');
    expect(Math.min(...eps.flatMap((x) => zs(x.mesh)))).toBeCloseTo(s.op().sill, 3);
    const cut = (offset: number) => {
      const c = {
        kind: 'section',
        points: [vec(offset, -2000), vec(offset, 2000)],
        depth: null,
      } as unknown as Section;
      return wallCut(s.f.model, s.f.wall(s.w), sectionFrame(c), null).filter((p) => p.layer === 2);
    };
    // Řez 20 mm uvnitř otvoru jde zateplením v ostění po celé výšce okna v obou pásech.
    const span = cut(s.op().offset + 20).flatMap((p) => p.shapes.flatMap((x) => x.outer.map((q) => q.y)));
    expect(Math.min(...span)).toBeLessThan(s.op().sill + 1);
  });

  it('navrh-nastaveni-zobrazeni / ostění: sokl v pohledu – díra je v obou pásech zmenšená o přetažení a omítku', () => {
    const s = setup();
    s.f.run('wallType.addBand', { typeId: s.typeId, height: 1500 });
    s.f.run('wallType.setBand', { typeId: s.typeId, bandIndex: 0, recess: 50 });
    const line = { kind: 'elevation', depth: null };
    const views = [
      [vec(0, -2000), vec(6000, -2000)],
      [vec(6000, 3000), vec(0, 3000)],
    ];
    const outside = views.map((points) => {
      const f = sectionFrame({ ...line, points } as unknown as Section);
      const wall = s.f.wall(s.w);
      return wallGeometryBands(s.f.model, wall).map((b) => {
        const { hole } = openingInView(b.model, s.op(), b.wall, f)!;
        const xs = hole.map((q) => q.x);
        return Math.round(Math.max(...xs) - Math.min(...xs));
      });
    });
    // Zevnitř omítka 15, zvenku přetažení 30 a omítka 10 – sokl i hlavní pás stejně.
    expect(outside.map((x) => [...new Set(x)]).sort()).toEqual([[W - 30], [W - 80]].sort());
  });

  it('navrh-nastaveni-zobrazeni / ostění: „zalomit“ u vrstvy má přednost před typem stěny a platí i pro prázdný otvor', () => {
    const s = setup();
    s.f.run('wallType.setWrap', { typeId: s.typeId, openings: 'none' });
    const kinds = () => revealAreas(s.f.model, s.op()).map((r) => r.layer);
    expect(kinds()).not.toContain(0);
    s.f.run('wallType.updateLayer', { typeId: s.typeId, layerIndex: 0, reveal: 'wrap' });
    expect(kinds()).toContain(0);
    // Prázdný otvor: zateplení se zalomí jen s příznakem „ano“, do poloviny stěny, 30 mm.
    const [hole] = s.f.run('opening.create', {
      wallId: s.w,
      offset: 500,
      width: 1000,
      height: 1200,
      sill: 900,
    });
    const own = () =>
      revealAreas(s.f.model, s.f.model.openings[hole!]!).filter((r) => r.kind === 'insulation');
    expect(own()).toEqual([]);
    s.f.run('wallType.updateLayer', { typeId: s.typeId, layerIndex: 2, reveal: 'wrap' });
    expect(own().map((r) => r.thickness)).toEqual([30]);
    // Od zdiva (315) do poloviny mezi vnitřním lícem zdiva a nezalomenou vnější omítkou (15 + 475) / 2.
    expect(own()[0]!.depth).toBeCloseTo(315 - 245, 3);
  });
});
