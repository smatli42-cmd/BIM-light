// Kličky oken a kliky dveří ve 3D (pokyn uživatele 2026-12-26: „všiml jsem si, že ve 3D u oken nejsou kličky“).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { meshProblem, isClosedMesh, meshVolume } from '../mesh/check.ts';
import { meshEdges } from '../mesh/crease.ts';
import { triangleCount, type TriMesh } from '../mesh/types.ts';
import { panel, split } from '../panel-grid/types.ts';
import { openingFill3d } from '../solids-3d/fill-solids-3d.ts';
import { readyNormals } from '../solids-3d/item-mesh.ts';
import { fixture } from '../testing/fixture.ts';
import * as shape from './handle-mesh.ts';
import { fillSolidsWithHardware, hardwareSolidsAt } from './hardware-solids.ts';
import { fillPlace } from './place.ts';
import type { FillPart } from './solids.ts';
import type { WindowType } from './types.ts';

const N = 'pokyn uživatele 2026-12-26 (kličky ve 3D)';

/** Stěna po ose x s oknem; strana otvírání je na +y nebo −y podle líce. */
function setup(template: string, type: Partial<WindowType> = {}, place: Record<string, unknown> = {}) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0));
  const [id, t] = f.run('window.place', { wallId: w, template, offset: 3000, openSide: 'ref', ...place });
  // Mřížka a tvar přímo v typu (jen vstup výpočtu), míry výplně přes instanci.
  const model = { ...f.model, windowTypes: { ...f.model.windowTypes } };
  model.windowTypes[t as string] = { ...(model.windowTypes[t as string] as WindowType), ...type };
  const o = model.openings[id as string]!;
  return { f, model, o, place: fillPlace(model, o)! };
}

/** Meze dílu v souřadnicích okna: x zleva ze strany otvírání, v od vnějšího líce, z nad spodkem otvoru. */
function local(s: ReturnType<typeof setup>, p: Pick<FillPart, 'mesh'>) {
  const pl = s.place;
  const at = (k: number) => p.mesh.filter((_, i) => i % 3 === k);
  const xs = at(0).map((x) => (pl.xAlongS ? x - pl.s0 : pl.s1 - x));
  const y0 = pl.wall.path.start.y;
  const vs = at(1).map((y) => (y - y0 - pl.vExt) * pl.inward);
  const zs = at(2).map((z) => z - pl.bottom);
  const range = (l: number[]) => [Math.min(...l), Math.max(...l)] as const;
  return { x: range(xs), v: range(vs), z: range(zs) };
}
const hw = (s: ReturnType<typeof setup>) => hardwareSolidsAt(s.place).map((p) => local(s, p));
const mid = (r: readonly [number, number]) => (r[0] + r[1]) / 2;

const SHAPES: Record<string, readonly TriMesh[]> = {
  'okenní rozeta': shape.windowRose(),
  'okenní páčka': shape.windowLever(true),
  'páčka bez rozety': shape.windowLever(false),
  'dveřní rozeta': shape.doorRose(),
  štít: shape.doorPlate(),
  'dveřní klika': shape.doorLever(true),
  koule: shape.doorKnob(true),
  madlo: shape.pullBar(800),
  'madlo střešního okna': shape.topBar(600),
  mušle: shape.flushShell(),
};

describe(N, () => {
  it(`${N} 1: okno i dveře mají kování v hrubé, střední i jemné podrobnosti stylu, stejné`, () => {
    for (const template of ['okno-1k', 'dvere-1k']) {
      const { f, o } = setup(template);
      const view = Object.values(f.model.views3d)[0]!;
      const counts = (['coarse', 'medium', 'fine'] as const).map((detail) => {
        const styles = Object.fromEntries(
          Object.entries(f.model.display.styles).map(([k, s]) => [k, { ...s, detail }]),
        );
        const m = { ...f.model, display: { ...f.model.display, styles } };
        const list = openingFill3d(m, view, o);
        return { all: list.length, round: list.filter((s) => s.round).length };
      });
      expect(counts[0]!.round).toBe(1);
      expect(counts[1]).toEqual(counts[0]);
      expect(counts[2]).toEqual(counts[0]);
    }
  });

  it(`${N} 1: kování je jedna síť s hladkými normálami a patří oknu (klik na kličku vybere okno)`, () => {
    const { f, o } = setup('okno-1k');
    const solids = openingFill3d(f.model, Object.values(f.model.views3d)[0]!, o);
    const [grip] = solids.filter((s) => s.round);
    expect(grip!.elementId).toBe(o.id);
    expect(readyNormals(grip!.mesh!)).toHaveLength(grip!.mesh!.length);
  });

  it(`${N} 2: otvíravé okno má kličku proti závěsům uprostřed výšky, páčka míří dolů, jen zevnitř`, () => {
    const s = setup('okno-1k');
    const [rose, lever] = hw(s);
    const t = s.place.type;
    // Závěsy vlevo → klička vpravo, na ose profilu křídla.
    expect(mid(rose!.x)).toBeCloseTo(t.width - t.frame.width - t.frame.sash / 2, 3);
    expect(mid(rose!.z)).toBeCloseTo(t.height / 2, 3);
    expect(lever!.z[0]).toBeCloseTo(t.height / 2 - 128, 3);
    expect(lever!.z[1]).toBeLessThan(t.height / 2 + 10);
    const face = s.place.frameDepth + t.frame.depth;
    expect(rose!.v[0]).toBeCloseTo(face, 3);
    for (const p of [rose!, lever!]) expect(p.v[0]).toBeGreaterThanOrEqual(face - 1e-6);
  });

  it(`${N} 2: sklopné okno má kličku nahoře uprostřed křídla, vyklápěcí dole; zavřená leží podél profilu`, () => {
    for (const op of ['tilt', 'top-hung', 'pivot'] as const) {
      const s = setup('okno-1k', { grid: panel(op) });
      const list = hw(s);
      expect(list).toHaveLength(2);
      const t = s.place.type;
      const rail = t.frame.width + t.frame.sash / 2;
      const [rose, lever] = list;
      expect(mid(rose!.x)).toBeCloseTo(t.width / 2, 3);
      expect(mid(rose!.z)).toBeCloseTo(op === 'tilt' ? t.height - rail : rail, 3);
      expect(lever!.x[1] - lever!.x[0]).toBeGreaterThan(120);
      expect(lever!.z[1] - lever!.z[0]).toBeLessThan(30);
    }
  });

  it(`${N} 2: pevné okno a pevné křídlo kličku nemají; nadsvětlík sklopný ano`, () => {
    expect(hw(setup('okno-pevne'))).toHaveLength(0);
    expect(hw(setup('okno-1k', { grid: panel('fixed-sash') }))).toHaveLength(0);
    // Trojdílné okno: sklopný nadsvětlík, dvě otvíravá křídla, střed pevný.
    expect(hw(setup('okno-3d'))).toHaveLength(6);
  });

  it(`${N} 2: štulp má jednu kličku na hlavním křídle, sloupek dvě; zrcadlené okno na druhé straně`, () => {
    expect(hw(setup('okno-2k'))).toHaveLength(4);
    const at = (mirror: boolean) => {
      const s = setup('okno-stulp');
      const list = hw({ ...s, place: { ...s.place, fill: { ...s.place.fill, mirror } } });
      expect(list).toHaveLength(2);
      return mid(list[0]!.x);
    };
    // Hlavní (otvíravě-sklopné) je pravé: osa kliky je kousek vpravo od středu, zrcadlené vlevo.
    expect(at(false)).toBeGreaterThan(750);
    expect(at(true)).toBeCloseTo(1500 - at(false), 3);
    // Dvoukřídlé dveře: klika z obou stran jen na jednom křídle.
    expect(hw(setup('dvere-2k'))).toHaveLength(4);
    // Nestejná křídla: hlavní je širší.
    const grid = split('cols', [panel('turn', 'left'), panel('turn', 'right')], [900, null], 0);
    const wide = hw(setup('okno-stulp', { grid }));
    expect(wide).toHaveLength(2);
    expect(mid(wide[0]!.x)).toBeLessThan(960);
  });

  it(`${N} 2: balkonové dveře klička zevnitř, HS portál madlo zevnitř, posuvné dveře mušle z obou stran, vchodové madlo zvenku`, () => {
    const inside = (s: ReturnType<typeof setup>) => {
      const face = s.place.frameDepth + s.place.type.frame.depth;
      return hw(s).map((p) => (p.v[0] > face - 1e-6 ? 'uvnitř' : 'venku'));
    };
    expect(inside(setup('dvere-balkonove'))).toEqual(['uvnitř', 'uvnitř']);
    expect(inside(setup('hs-portal'))).toEqual(['uvnitř', 'uvnitř', 'uvnitř']);
    expect(inside(setup('dvere-posuvne'))).toEqual(['uvnitř', 'venku']);
    expect(inside(setup('dvere-vchodove'))).toEqual(['uvnitř', 'uvnitř', 'venku', 'venku', 'venku']);
    const rod = hw(setup('dvere-vchodove'))[2]!;
    expect(rod.z[1] - rod.z[0]).toBeCloseTo(800, 3);
  });

  it(`${N} 3: tvary jsou uzavřené, s plochami ven, bez dlouhých hran a s málo trojúhelníky`, () => {
    for (const [name, list] of Object.entries(SHAPES))
      for (const m of list) {
        expect([name, meshProblem(m)]).toEqual([name, null]);
        expect(isClosedMesh(m) && meshVolume(m) > 0).toBe(true);
        expect(triangleCount(m)).toBeLessThanOrEqual(450);
      }
  });

  it(`${N} 3: páčka je zahnutá a oblá – od líce vystupuje krček, konec páky je mimo osu čepu, žádný pravoúhlý hranol`, () => {
    const [m] = shape.windowLever(true) as [TriMesh];
    const size = (k: 'x' | 'y' | 'z') => {
      const v = m.points.map((p) => p[k]);
      return Math.max(...v) - Math.min(...v);
    };
    expect(size('z')).toBeGreaterThan(125);
    expect(size('y')).toBeGreaterThan(35);
    // Objem je zlomek obalu (hranol by ho vyplnil) a každá hrana sítě má dva trojúhelníky.
    expect(meshVolume(m)).toBeLessThan(0.45 * size('x') * size('y') * size('z'));
    expect(meshEdges(m.triangles, m.points.length)).toHaveLength(m.triangles.length / 2);
  });

  it(`${N} 4: výška kliky podle typu, strana otvírání podle osazení, otočená strana stěny`, () => {
    const s = setup('dvere-1k');
    const h = { ...s.place.type.hardware, handleHeight: 900 };
    const low = setup('dvere-1k', { hardware: h });
    expect(mid(hw(low)[0]!.z)).toBeCloseTo(900, 3);
    const flipped = setup('okno-1k', {}, { openSide: 'opp' });
    const face = flipped.place.frameDepth + flipped.place.type.frame.depth;
    expect(hw(flipped)[0]!.v[0]).toBeCloseTo(face, 3);
    expect(flipped.place.inward).toBe(-s.place.inward);
  });

  it(`${N} 4: posun rámu v ostění posune i kličku`, () => {
    const at = (offset: number) => {
      const s = setup('okno-1k', { placement: { ref: 'exterior', offset } });
      return hw(s)[0]!.v[0];
    };
    expect(at(120) - at(40)).toBeCloseTo(80, 3);
  });

  it(`${N} 4: šikmé, půlkruhové a kulaté okno – rozeta leží celá na profilu křídla`, () => {
    const slope = { kind: 'slope', rise: 1000, high: 'left' } as const;
    // Závěsy vlevo → klička na nízké pravé straně (svislá hrana jen 200 mm), nahoře šikmina.
    const low = setup('okno-sikme', { grid: panel('turn'), shape: slope, hardware: handle() });
    const t = low.place.type;
    const [rose] = hw(low);
    expect(rose!.z[1]).toBeLessThan(t.height - 1000);
    expect(mid(rose!.x)).toBeCloseTo(t.width - t.frame.width - t.frame.sash / 2, 3);
    // Sklopné šikmé: klička na šikmém profilu, páčka sleduje sklon.
    const tilt = hw(setup('okno-sikme', { grid: panel('tilt'), shape: slope, hardware: handle() }));
    expect(tilt[1]!.z[1] - tilt[1]!.z[0]).toBeGreaterThan(60);
    // Kruh: klička na boku profilu, ne v rohu opsaného čtverce.
    const round = setup('okno-kulate', { grid: panel('turn'), hardware: { ...handle(), handleHeight: 600 } });
    const c = hw(round)[0]!;
    const R = round.place.type.width / 2 - round.place.type.frame.width;
    const d = Math.hypot(mid(c.x) - 400, mid(c.z) - 400);
    expect(d).toBeLessThan(R);
    expect(d).toBeGreaterThan(R - round.place.type.frame.sash);
  });

  it(`${N} 4: v obloukové stěně se klička nezkreslí`, () => {
    const f = fixture();
    const [w] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(1500, 0), end: vec(-1500, 0), bulge: 1 },
    });
    const [id] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: 1500, openSide: 'ref' });
    const parts = fillSolidsWithHardware(f.model, f.model.openings[id as string]!);
    const lever = parts.filter((p) => p.role === 'hardware')[1]!;
    const volume = (mesh: readonly number[]) => {
      const at = (i: number) => ({ x: mesh[i]!, y: mesh[i + 1]!, z: mesh[i + 2]! });
      const points = Array.from({ length: mesh.length / 3 }, (_, i) => at(3 * i));
      return meshVolume({ points, triangles: points.map((_, i) => i), edges: [] });
    };
    expect(volume(lever.mesh)).toBeCloseTo(meshVolume(shape.windowLever(true)[0]!), 0);
  });
});

const handle = (): WindowType['hardware'] => ({
  ...{ handle: 'window', rosette: 'rosette', lock: 'none', hinges: 2, handleHeight: 0 },
  ...{ closer: false, ventilation: false, childLock: false, product: '' },
});
