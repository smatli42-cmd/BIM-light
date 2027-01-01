// Podhled pod boční zdí vikýře (bod 5 nálezů ze skutečného projektu, zadání 1. 1. 2027): šikmina, rovný strop i kaslík jdou pod
// zdí stejně jako vedle ní a zeď do nich nezasahuje. Scéna je vymyšlená.
import { describe, expect, it } from 'vitest';
import { insidePolygons } from '../covering/clip-line.ts';
import { vec } from '../geometry/index.ts';
import { roofProjection } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { exactCutRows } from '../section/content.ts';
import { wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { CEILING_TYPE_ID } from '../slab-roof/library.ts';
import { wallSolids } from '../solids-3d/index.ts';
import { fixture } from '../testing/fixture.ts';
import { solidVolume } from '../testing/reveal-fixture.ts';
import type { Wall } from '../wall/types.ts';

const Z = 'nálezy z praxe 1. 1. 2027 / podhled pod boční zdí vikýře';
const [X0, X1, CEILING] = [5000, 9000, 2700] as const;

/** Sedlový dům 16 × 14 m, střecha 22° na nadezdívce 1 200, vikýř v líci fasády x 5 000–9 000, rovný strop +2 700. */
function attic(o: { detach?: boolean; box?: boolean }) {
  const f = fixture();
  const { storeyId } = f;
  const wallType = f.type('Obvodová zateplená 465');
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 22, refOffset: 1200 },
    rect: { a: vec(0, 0), b: vec(16000, 14000) },
  });
  const [typeId] = f.run('dormerType.create', {
    ...{ name: 'Zděný', frontWallTypeId: wallType, cheekWallTypeId: wallType },
  });
  const [dormer = ''] = f.run('dormer.create', {
    ...{ typeId, roofId, edge: 0, along: (X0 + X1) / 2, width: X1 - X0, roofTo: 'slope', slope: 3 },
    ...{ front: 'facade', frontHeight: 3000, eaveDistance: 0 },
    window: false,
  });
  const [slabId = ''] = f.run('slab.create', {
    ...{ storeyId, typeId: CEILING_TYPE_ID, slabFunction: 'ceiling', topOffset: CEILING + 214 },
    rect: { a: vec(0, 3000), b: vec(16000, 11000) },
  });
  f.run('slab.joinRoof', { slabId, roofId });
  if (o.box) {
    const [beamType] = f.run('beamType.create', { name: 'T', width: 150, height: 200 });
    const at = (x: number) => ({ x, y: 3400, z: CEILING - 151 });
    const beam = {
      storeyId,
      role: 'beam',
      typeId: beamType,
      vAlign: 'bottom',
      start: at(500),
      end: at(15500),
    };
    f.run('beamBox.create', { beamIds: f.run('beam.create', beam) });
  }
  if (o.detach) f.run('dormer.detach', { dormerIds: [dormer] });
  const cheeks = Object.values(f.model.elements).filter(
    (w): w is Wall => w.category === 'wall' && !!w.roofBase && w.path.start.x === w.path.end.x,
  );
  const line = (x: number) => ({ start: vec(x, -1000), end: vec(x, 7000) });
  /** Desky podhledu (spodní viditelná vrstva) v řezu napříč okapem: prvek, rozsah a výšky. */
  const boards = (x: number) => {
    const [id = ''] = f.run('section.create', line(x));
    return exactCutRows(f.model, f.model.sections[id]!)
      .filter((r) => r.elementId === roofId || ['slab', 'ceiling'].includes(r.category))
      .flatMap((r) =>
        r.pieces
          .filter((p) => /Sádrokarton/.test(f.model.materials[p.materialId ?? '']?.name ?? ''))
          .map((p) => [r.elementId, ...[p.u0, p.u1, p.bottom, p.top].map(Math.round)].join(' ')),
      )
      .sort();
  };
  const inCheek = (x: number, y: number, z: number) => {
    const { start, end } = line(x);
    const frame = sectionFrame({ points: [start, end], direction: 'left', depth: null });
    return cheeks.some((w) =>
      wallCut(f.model, w, frame, null).some((c) => insidePolygons(vec(y + 1000, z), c.shapes)),
    );
  };
  return { f, roofId, cheeks, boards, inCheek };
}

const CASES = [
  ['živý', { box: true }],
  ['odpojený', { box: true, detach: true }],
  ['bez kaslíku', {}],
] as const;

describe(Z, () => {
  it.each(CASES)(`${Z}: desky jsou v tloušťce zdi stejné jako vedle ní (%s)`, (_n, o) => {
    const { boards } = attic(o);
    for (const [beside, ...inside] of [
      [X0 - 60, X0 + 60, X0 + 300, X0 + 455],
      [X1 + 60, X1 - 60, X1 - 300, X1 - 455],
    ] as const) {
      const want = boards(beside);
      expect(want.length).toBeGreaterThan(1);
      for (const x of inside) expect([x, boards(x)]).toEqual([x, want]);
    }
  });

  it.each(CASES)(`${Z}: zeď začíná nad obložením a nad rovným stropem (%s)`, (_n, o) => {
    const { inCheek } = attic(o);
    // Spodní líc šikminy nad y = 2 000: referenční čára 1 200 + 2 000 · tg 22°, obložení je pod ní.
    const ref = 1200 + 2000 * Math.tan((22 * Math.PI) / 180);
    for (const x of [X0 + 300, X1 - 300]) {
      expect(inCheek(x, 2000, ref - 3)).toBe(false);
      expect(inCheek(x, 2000, ref + 3)).toBe(true);
      // Nad rovným stropem tl. 214 zeď začíná na jeho horním líci.
      const y = (CEILING + 60 - 1200) / Math.tan((22 * Math.PI) / 180);
      expect(inCheek(x, y, CEILING + 211)).toBe(false);
      expect(inCheek(x, y, CEILING + 217)).toBe(true);
    }
  });

  it(`${Z}: obložení pod zdí v pohledu zvenku nezakryje čelo vikýře`, () => {
    const { f, roofId } = attic({});
    const points = [vec(-2000, -3000), vec(18000, -3000)] as const;
    const frame = sectionFrame({ points: [...points], direction: 'left', depth: null });
    const roof = f.model.elements[roofId] as Roof;
    // Šikmina začíná v líci fasády ve výšce 1 200; čelo vikýře ji tu zvenku kryje po celé šířce otvoru.
    // Jen rovina s vikýřem; protější je vidět až za ním.
    const shapes = roofProjection(f.model, roof, frame, null).flatMap((p) => (p.plane === 0 ? p.shapes : []));
    for (const x of [X0 + 200, X1 - 200])
      expect([x, insidePolygons(vec(x + 2000, 1300), shapes)]).toEqual([x, false]);
    expect(insidePolygons(vec(X0 - 200 + 2000, 1300), shapes)).toBe(true);
  });

  it(`${Z}: objem zdi ve výkazu a ve 3D je stejný`, () => {
    const { f, cheeks } = attic({ box: true });
    expect(cheeks).toHaveLength(2);
    for (const w of cheeks) {
      const solid = wallSolids(f.model, w).reduce((a, s) => a + solidVolume(s), 0) / 1e9;
      expect(solid).toBeCloseTo(wallQuantities(f.model, w, 0).volume, 2);
    }
  });
});
