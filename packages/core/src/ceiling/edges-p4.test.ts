import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { isClosedMesh, meshVolume } from '../mesh/check.ts';
import { ceilingBoards, ceilingFaces, edgeLines, profiledRuns } from './edge-bodies.ts';
import { CEILING_EDGE_KINDS, CEILING_WALL_KINDS } from './edge-types.ts';
import { boxOf } from './level-box.ts';
import { ringsOf } from './segments.ts';
import { ceilingSummary } from './summary.ts';
import { flat, island, living } from './testing.ts';
import { roomHeights } from './zones.ts';

const P = 'navrh-podhledy P4';
const M2 = 1e6;

const radii = (pts: readonly Vec2[], c: Vec2) => pts.map((p) => Math.hypot(p.x - c.x, p.y - c.y));

describe(`${P}: obývák z makety`, () => {
  it(`${P}: plochy 18,84 / 8,70 / 5,40 / 1,62, LED 21,30 m, záclonový kaslík 7,20 m, čela 7,66 m²`, () => {
    const t = living();
    const x = t.sum();
    expect(x.levels.map((l) => Number((l.area / M2).toFixed(2)))).toEqual([18.84, 8.7, 5.4, 1.62]);
    expect(x.ledLength).toBeCloseTo(21300, 0);
    const curtain = x.wallEdges.filter((e) => e.type.kind === 'curtain');
    expect(curtain).toMatchObject([{ wallId: t.walls[3], height: 300, facing: 'jižní', windows: false }]);
    expect(curtain[0]?.length).toBeCloseTo(7200, 0);
    expect(x.wallEdges.filter((e) => e.type.kind === 'fixed').reduce((a, e) => a + e.length, 0)).toBeCloseTo(
      16800,
      0,
    );
    const straight = x.edges.filter((e) => e.type.kind === 'straight').reduce((a, e) => a + e.length, 0);
    expect(straight).toBeCloseTo(5100, 0);
    expect(x.faceArea / M2).toBeCloseTo(7.66, 2);
  });

  it(`${P}: v pruhu záclonového kaslíku je výška ke stropu, objem 92,6 m³ a pod 2 500 mm 20 %`, () => {
    const t = living();
    expect((t.sum().room?.volume ?? 0) / 1e9).toBeCloseTo(92.6, 1);
    expect(Math.round((t.sum().room?.lowShare ?? 0) * 100)).toBe(20);
    const zones = roomHeights(t.f.model, t.room()).zones;
    expect(zones.find((z) => z.ceilingId === null)?.height).toBe(2800);
  });

  it(`${P}: kaslík jde se stěnou, když se posune`, () => {
    const t = living();
    t.f.run('selection.move', { wallIds: [t.walls[3]], vector: { x: 0, y: -300 } });
    const y = Math.min(
      ...ringsOf(t.s().boards)
        .flat()
        .map((p) => p.y),
    );
    expect(y).toBeCloseTo(-100, 3);
    expect(t.sum().wallEdges.find((e) => e.type.kind === 'curtain')?.wallId).toBe(t.walls[3]);
  });
});

describe(`${P}: ostrůvek podle náčrtu uživatele`, () => {
  it(`${P}: roh se uloží jako poloměr, obrys, krček i LED jsou soustředné`, () => {
    const t = island();
    expect(t.s().ceiling.levels?.[0]?.shape).toMatchObject({ kind: 'own', radius: 250 });
    expect(t.s().ceiling.levels?.[0]?.shape).toHaveProperty('points.length', 4);
    const [run] = profiledRuns(t.f.model, t.s()).filter((p) => p.run.levelId === t.id);
    expect(run?.run.chain.closed).toBe(true);
    const l = edgeLines(run as NonNullable<typeof run>);
    // Střed levého dolního rohu leží 250 mm od obou stran.
    const c = vec(3250, 2150);
    const corner = (pts: readonly Vec2[] | null) =>
      radii(
        (pts ?? []).filter((p) => p.x < c.x - 1 && p.y < c.y - 1),
        c,
      );
    for (const [pts, r] of [
      [l.edge, 250],
      [l.neck, 100],
      [l.led, 250 - 12.5 - 8.5],
    ] as const) {
      expect(corner(pts).length).toBeGreaterThan(10);
      for (const v of corner(pts)) expect(v).toBeCloseTo(r, 0);
    }
  });

  it(`${P}: krček jde k podhledu, nebo přímo k holému stropu`, () => {
    for (const [bare, top] of [
      [false, 2712.5],
      [true, 2800],
    ] as const) {
      const t = island(bare);
      const boards = ceilingFaces(t.f.model, t.s()).filter((x) => x.role === 'board');
      const neck = boards.find((x) => x.z1 > 2500);
      const lip = boards.find((x) => x.z1 < 2500);
      expect([neck?.z0, neck?.z1]).toEqual([2412.5, top]);
      expect(lip?.z1).toBe(2430);
      const b = boxOf(ringsOf(neck?.polygons ?? []).flat());
      expect([b.x0, b.x1, b.y0, b.y1].map(Math.round)).toEqual([3150, 4050, 2050, 2950]);
    }
  });

  it(`${P}: poloměr větší než půl strany se odmítne, zmenšená úroveň si ho zmenší`, () => {
    const t = island();
    const ref = { ceilingId: t.ceilingId, levelId: t.id };
    const r = t.f.editor.execute('ceiling.updateLevel', { ...ref, radius: 700 });
    expect(JSON.stringify(r)).toContain('Poloměr jde od 0 do 600 mm');
    t.f.run('ceiling.updateLevel', { ...ref, width: 400 });
    expect(ceilingSummary(t.f.model, t.s()).levels[1]?.area).toBeGreaterThan(0);
  });

  it(`${P}: kaslík hlubší než poloměr rohu má krček s ostrým rohem a bez smyček`, () => {
    const t = island();
    t.f.run('ceilingEdgeType.update', { edgeTypeId: t.type()?.id, width: 400 });
    const neck = ceilingFaces(t.f.model, t.s()).find((x) => x.role === 'board' && x.z1 > 2500);
    const b = boxOf(ringsOf(neck?.polygons ?? []).flat());
    expect([b.x0, b.x1].map(Math.round)).toEqual([3400, 3800]);
    expect(neck?.polygons).toHaveLength(1);
  });

  it(`${P}: kruh se ukládá jako oblouk`, () => {
    const t = flat();
    const k = Math.SQRT2 - 1;
    const ceilingId = t.add({
      points: [vec(3000, 2500), vec(3600, 1900), vec(4200, 2500), vec(3600, 3100)],
      bulges: [k, k, k, k],
      clearHeight: 2400,
    });
    expect(ceilingSummary(t.f.model, t.ceiling(ceilingId)).area).toBeCloseTo(Math.PI * 600 ** 2, -3);
    expect(t.ceiling(ceilingId).ceiling.outline).toMatchObject({ bulges: [k, k, k, k] });
  });
});

describe(`${P}: osm tvarů mezi výškami a šest u stěny`, () => {
  it.each(CEILING_EDGE_KINDS)(`${P}: tvar %s dá uzavřená tělesa mezi oběma výškami`, (kind) => {
    const t = living();
    t.f.run('ceiling.setEdge', { ceilingId: t.ceilingId, a: t.island, b: 'base', edge: kind });
    const faces = ceilingFaces(t.f.model, t.s()).filter((x) => x.levelId === t.island);
    expect(faces.length).toBeGreaterThan(0);
    for (const x of faces) {
      expect(x.z0).toBeGreaterThanOrEqual(2400 - 1e-6);
      expect(x.z1).toBeLessThanOrEqual(2662.5 + 1e-6);
      if (x.mesh) {
        expect(isClosedMesh(x.mesh)).toBe(true);
        expect(meshVolume(x.mesh)).toBeGreaterThan(1e6);
      }
    }
    expect(Math.max(...faces.map((x) => x.z1))).toBeCloseTo(2662.5, 3);
    const row = t.sum().edges.find((e) => e.lower.id === t.island);
    expect(row?.type.kind).toBe(kind);
  });

  it.each(CEILING_WALL_KINDS)(`${P}: ukončení %s u všech stěn`, (kind) => {
    const t = living();
    t.f.run('ceiling.setWallEdge', { ceilingId: t.ceilingId, edge: kind });
    const x = t.sum();
    expect(x.wallEdges.map((e) => e.type.kind)).toEqual([kind, kind, kind, kind]);
    const open = { curtain: 200, curtainLed: 220, ledWall: 100 }[kind as string] ?? 0;
    const b = boxOf(ringsOf(t.s().boards).flat());
    expect([b.x0, b.y0, b.x1, b.y1].map(Math.round)).toEqual([open, open, 7200 - open, 5000 - open]);
  });

  it(`${P}: šikmé čelo 45° má přesah rovný výšce, vyšší deska začíná až za ním`, () => {
    const t = living();
    t.f.run('ceiling.setEdge', { ceilingId: t.ceilingId, a: t.island, b: 'base', edge: 'sloped' });
    const base = ceilingBoards(t.f.model, t.s()).find((r) => r.levelId === 'base');
    const hole = base?.polygons.flatMap((p) => p.holes)[0] ?? [];
    const b = boxOf(hole);
    expect([b.x0, b.x1].map(Math.round)).toEqual([1000 - 250, 2800 + 250]);
  });

  it(`${P}: vlastní profil z knihovny se roztáhne na výšku čela`, () => {
    const t = living();
    const [profileId] = t.f.run('profile.create', {
      name: 'Římsa',
      contour: { points: [vec(0, 0), vec(40, 60), vec(40, 100), vec(0, 100)], bulges: [0.3, 0, 0, 0] },
    });
    t.f.run('ceiling.setEdge', { ceilingId: t.ceilingId, a: t.island, b: 'base', edge: 'custom' });
    const type = Object.values(t.f.model.ceilingEdgeTypes).find((x) => x.kind === 'custom');
    t.f.run('ceilingEdgeType.update', { edgeTypeId: type?.id, profileId, width: 80 });
    const [face] = ceilingFaces(t.f.model, t.s()).filter((x) => x.mesh);
    expect(face?.mesh && isClosedMesh(face.mesh)).toBe(true);
    expect([face?.z0, face?.z1]).toEqual([2400, 2662.5]);
    expect(JSON.stringify(t.f.editor.execute('profile.delete', { profileId }))).toContain('Vlastní profil');
  });
});
