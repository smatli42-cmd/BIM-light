// Nadezdívka pod rohem čela a boční zdi vikýře (nález 1. 1. 2027): boční zeď začíná až na střeše, pod ní jde čelo v líci
// fasády rovně až ke zdi vedle. Dřív tam od podlahy po šikminu zůstal trojúhelníkový výřez. Scéna je vymyšlená.
import { describe, expect, it } from 'vitest';
import { insidePolygons } from '../covering/clip-line.ts';
import { vec } from '../geometry/index.ts';
import { drawView } from '../view/draw-view.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { wallSolids } from '../solids-3d/index.ts';
import { fixture } from '../testing/fixture.ts';
import { solidVolume } from '../testing/reveal-fixture.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { Wall } from '../wall/types.ts';

const Z = 'nález 1. 1. 2027 / nadezdívka pod rohem vikýře';
const [X0, X1, T, KNEE] = [5000, 9000, 465, 1200] as const;
const TAN = Math.tan((22 * Math.PI) / 180);

/** Nadezdívka 1 200 se zateplením, střecha 22°, zděný vikýř x 5 000–9 000 s čelem výšky 3 000 v líci fasády. */
function house(o: { detach?: boolean; ring?: boolean; front?: 'roof' } = {}) {
  const f = fixture();
  const { storeyId } = f;
  const wallType = f.type('Obvodová zateplená 465');
  const walls = f
    .run('wall.chain', {
      ...{ storeyId, typeId: wallType, closed: true },
      height: { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
      points: [vec(T, T), vec(T, 14000 - T), vec(16000 - T, 14000 - T), vec(16000 - T, T)],
    })
    .filter((id) => f.model.elements[id]?.category === 'wall');
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 22, refOffset: KNEE },
    rect: { a: vec(0, 0), b: vec(16000, 14000) },
  });
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  if (o.ring) f.run('wall.setRingBeam', { wallIds: walls, height: 250 });
  const [typeId] = f.run('dormerType.create', {
    ...{ name: 'Zděný', frontWallTypeId: wallType, cheekWallTypeId: wallType },
  });
  const [dormer = ''] = f.run('dormer.create', {
    ...{ typeId, roofId, edge: 0, along: (X0 + X1) / 2, width: X1 - X0, roofTo: 'slope', slope: 3 },
    ...(o.front
      ? { front: 'roof', frontHeight: 1500, eaveDistance: 1500 }
      : { front: 'facade', frontHeight: 3000, eaveDistance: 0 }),
    window: false,
  });
  const part = (key: string) => Object.values(f.model.elements).find((e) => e.generator?.key === key) as Wall;
  const ids = { front: part('front').id, cheeks: [part('cheekA').id, part('cheekB').id] };
  if (o.detach) f.run('dormer.detach', { dormerIds: [dormer] });
  const wall = (id: string) => f.model.elements[id] as Wall;
  const all = Object.values(f.model.elements).filter((e): e is Wall => e.category === 'wall');
  /** Kolik zdí má v řezu x hmotu v bodě (y, z). */
  const at = (x: number) => {
    const frame = sectionFrame({ points: [vec(x, -1000), vec(x, 7000)], direction: 'left', depth: null });
    const cuts = all.map((w) => wallCut(f.model, w, frame, null).flatMap((p) => p.shapes));
    return (y: number, z: number) => cuts.filter((s) => insidePolygons(vec(y + 1000, z), s)).length;
  };
  return { f, ids, wall, all, at };
}

const volume = (f: ReturnType<typeof house>['f'], w: Wall) =>
  wallSolids(f.model, w).reduce((s, x) => s + solidVolume(x), 0) / 1e9;
const CASES = [
  ['živý', {}],
  ['odpojený', { detach: true }],
  ['s věncem', { ring: true }],
] as const;

describe(Z, () => {
  it.each(CASES)(
    `${Z}: zdivo je v řezu rohem od podlahy až nad šikminu bez mezery a překryvu (%s)`,
    (_n, o) => {
      const { at } = house(o);
      for (const x of [X0 + 8, X0 + 60, X0 + 200, X0 + 400, X1 - 8, X1 - 60, X1 - 200, X1 - 400]) {
        const n = at(x);
        // Mimo úhlopříčku rohu, kde se obě zdi jen dotýkají.
        for (const y of [40, 170, 370])
          for (const z of [20, 600, 1100, KNEE - 30, KNEE + y * TAN - 30, KNEE + y * TAN + 30, 1700, 2600])
            expect([x, y, z, n(y, z)]).toEqual([x, y, z, 1]);
        // Za čelem v místnosti pod šikminou nic nestojí.
        expect(n(T + 100, 1100)).toBe(0);
      }
    },
  );

  it.each(CASES)(`${Z}: objem čela je spočítaný rukou, 3D i výkaz ho mají stejný (%s)`, (_n, o) => {
    const { f, ids, wall } = house(o);
    const front = wall(ids.front);
    const mine = wallQuantities(f.model, front, 0).volume;
    expect(mine).toBeCloseTo(volume(f, front), 3);
    for (const id of ids.cheeks)
      expect(wallQuantities(f.model, wall(id), 0).volume).toBeCloseTo(volume(f, wall(id)), 3);
    // Pod rohem (od podlahy po nejnižší bod boční zdi) celá šířka 4 m, nad ním pokos: z každého rohu polovina čtverce.
    const top = wallHeight(f.model, front).top / 1000;
    // Nejnižší bod boční zdi: referenční čára 1 200 v líci fasády, obložení šikminy končí u vnitřního líce čela.
    const foot = KNEE / 1000;
    const [t, w] = [T / 1000, (X1 - X0) / 1000];
    const above = (w - t) * t;
    // Vršek čela kopíruje střechu vikýře 3°, proto rozdíl v tloušťce zdi do 24 mm.
    const want = w * t * foot + above * (top - foot);
    expect(Math.abs(mine - want)).toBeLessThan(above * T * Math.tan((3 * Math.PI) / 180) * 1e-3);
  });

  it.each(CASES)(`${Z}: půdorys pod šikminou má čelo rovně až ke zdi vedle (%s)`, (_n, o) => {
    const { f, all } = house(o);
    const walls = new Set<string | undefined>(all.map((w) => w.id));
    const view = { ...Object.values(f.model.views)[0]!, cutPlane: 1000 };
    const m = { ...f.model, views: { ...f.model.views, [view.id]: view } };
    const fills = drawView(m, view.id).primitives.flatMap((p) =>
      p.kind === 'fill' && walls.has(p.source.elementId) ? [p.polygon] : [],
    );
    // Body u vnitřního líce čela těsně vedle kraje: tam byl výřez nejširší.
    for (const x of [X0 - 30, X0 + 8, X0 + 60, X0 + 200, X1 - 200, X1 - 60, X1 - 8, X1 + 30])
      expect([x, fills.some((p) => insidePolygons(vec(x, T - 20), [{ outer: p, holes: [] }]))]).toEqual([
        x,
        true,
      ]);
  });

  it(`${Z}: čelo stojící na střeše má roh beze změny`, () => {
    const { f, ids, wall } = house({ front: 'roof' });
    const front = wall(ids.front);
    expect(front.roofBase).toBeDefined();
    expect(wallQuantities(f.model, front, 0).volume).toBeCloseTo(volume(f, front), 2);
  });
});
