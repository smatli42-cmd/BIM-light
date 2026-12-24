// Úpravy typu s výškovými pásy (docs/editor-typu-skladby.md, akceptační list 1, 6, 7): co patří hlavnímu pásu,
// výchozí pás příkazů a povrchy líců soklu při dělení a mazání pásů.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { wallJunction } from '../junction/wall.ts';
import { elementFaces } from '../surface-pattern/faces.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { height3000, materialId, plainType, plinthType } from '../testing/stacked-wall.ts';
import { modelAtLevel } from '../wall/band-model.ts';
import { bandThickness } from '../wall/layers.ts';
import { getWall } from '../wall/queries.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { prismVolume } from '../wall-roof/prisms.ts';
import { wallQuantities } from '../schedule/quantities.ts';

const DOC = 'editor-typu-skladby / pásy';
const v = (x: number, y: number) => ({ x, y });
const bandsOf = (f: Fixture, id: Id) => f.model.wallTypes[id]?.bands ?? [];
const wallOn = (f: Fixture, typeId: Id, extra: Record<string, unknown> = {}) =>
  f.line(v(0, 0), v(4000, 0), { typeId, height: height3000(f), ...extra });

describe(`${DOC}: úpravy typu s pásy`, () => {
  it(`${DOC} 7: tloušťka stěny je tloušťka hlavního pásu i u soklu vyššího než 1 m`, () => {
    const f = fixture();
    const typeId = plinthType(f, 'Vysoký sokl', 1200);
    const wall = wallOn(f, typeId);
    f.run('wall.setThickness', { wallIds: [wall], thickness: 480 });
    expect(f.wall(wall).typeId).toBe(typeId);
    f.run('wall.setThickness', { wallIds: [wall], thickness: 530 });
    expect(bandsOf(f, f.wall(wall).typeId).map(bandThickness)).toEqual([510, 530]);
  });

  it(`${DOC} 1: sokl bez jádra nechá stěnám čáru na líci jádra a hlavní pás na místě`, () => {
    const f = fixture();
    const typeId = plinthType(f);
    const wall = wallOn(f, typeId);
    f.run('wall.setReferenceLine', { wallIds: [wall], referenceLine: 'core-face' });
    const before = wallJunction(f.model, f.wall(wall)).outlines;
    f.run('wallType.updateLayer', { typeId, bandIndex: 0, layerIndex: 1, function: 'insulation' });
    expect(f.wall(wall).referenceLine).toBe('core-face');
    expect(wallJunction(f.model, f.wall(wall)).outlines).toEqual(before);
    f.run('wallType.updateLayer', { typeId, bandIndex: 1, layerIndex: 1, function: 'insulation' });
    expect(f.wall(wall).referenceLine).toBe('face');
  });

  it(`${DOC} 7: příkazy vrstev bez pásu mění hlavní pás, stejně jako ho čtou dotazy`, () => {
    const f = fixture();
    const typeId = plinthType(f);
    const xps = materialId(f, 'insulation-xps');
    const low = bandsOf(f, typeId)[0]?.layers;
    f.run('wallType.updateLayer', { typeId, layerIndex: 1, thickness: 250 });
    f.run('wallType.setLayerMaterial', { typeId, layerIndex: 2, materialId: xps });
    expect(bandsOf(f, typeId)[0]?.layers).toEqual(low);
    expect(bandsOf(f, typeId)[1]?.layers.map((l) => l.thickness)).toEqual([10, 250, 160, 10]);
    expect(bandsOf(f, typeId)[1]?.layers[2]?.materialId).toBe(xps);
  });

  it(`${DOC} 1: přetřený líc soklu zůstane při dělení a smazání pásů u svého pásu`, () => {
    const f = fixture();
    const typeId = plinthType(f);
    const wall = wallOn(f, typeId);
    const paint = Object.keys(f.model.display.appearances ?? {})[0] as string;
    const painted = () =>
      elementFaces(f.model, f.wall(wall)).flatMap((x) => (x.painted ? [[x.key, x.origin.z]] : []));
    f.run('surface.paint', { elementId: wall, face: 'opp:0', appearanceId: paint });
    expect(painted()).toEqual([['opp:0', 0]]);
    // Nový pás pod sokl: natřený díl je teď druhý odspodu.
    f.run('wallType.splitBand', { typeId, bandIndex: 0, height: 100 });
    expect(Object.keys(f.wall(wall).surfaces ?? {})).toEqual(['opp:1']);
    f.run('wallType.removeBand', { typeId, bandIndex: 0 });
    expect(painted()).toEqual([['opp:0', 0]]);
    // Smazaný hlavní pás: hlavní je sokl a jeho líc má klíč bez pásu.
    f.run('wallType.removeBand', { typeId, bandIndex: 1 });
    expect(Object.keys(f.wall(wall).surfaces ?? {})).toEqual(['opp']);
  });

  it(`${DOC} 6: jednopásová stěna má napojení na soused s pásy v mezipaměti pro každý pás zvlášť`, () => {
    const f = fixture();
    const wall = wallOn(f, plinthType(f));
    const side = f.line(v(4000, 0), v(4000, -4000), {
      typeId: plainType(f),
      height: height3000(f),
      connections: [{ end: 'start', wallId: wall, at: 'ATEND' }],
    });
    const at = (z: number) => {
      const m = modelAtLevel(f.model, z);
      return wallJunction(m, getWall(m, side) as never);
    };
    const [low, high] = [at(100), at(2000)];
    expect(low.layers).not.toEqual(high.layers);
    expect(at(100)).toBe(low);
    expect(at(2000)).toBe(high);
  });

  it(`${DOC} 8: vrstva zkrácená pod střechou má u jednoho pásu stejný výkaz jako před pásy`, () => {
    const f = fixture();
    const typeId = plainType(f);
    const wall = wallOn(f, typeId);
    const roofType = Object.keys(f.model.roofTypes)[0];
    const rect = { a: v(-500, -3000), b: v(4500, 3000) };
    f.run('roof.create', { storeyId: f.storeyId, typeId: roofType, rect, shape: 'gable', refOffset: 2500 });
    f.run('wall.attachRoof', { wallIds: [wall] });
    f.run('wallType.updateLayer', { typeId, layerIndex: 2, extendTop: -250 });
    const w = f.wall(wall);
    const q = wallQuantities(f.model, w, 0).layers[2];
    const polys = wallGeometry(f.model, w).layers[2]?.polygons ?? [];
    const h = wallHeight(f.model, w);
    const prisms = wallLayerPrisms(f.model, w, polys, h.bottom, h.flatTop - 250) ?? [];
    expect(prisms.length).toBeGreaterThan(0);
    expect(q?.volume).toBeCloseTo(prisms.reduce((s, p) => s + prismVolume(p), 0) / 1e9, 6);
  });
});
