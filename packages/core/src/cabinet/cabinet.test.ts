import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import type { Detail } from '../style/types.ts';
import { cabinetBox } from './frame.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const N = 'navrh-nabytek N1';

/** Skříň ze vzoru výkresu uživatele (kap. 3a): 820 × 1500 × 280, sokl 80, dvoukřídlá dvířka. */
function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 820,
    height: 1500,
    depth: 280,
    plinth: 80,
    shelves: 2,
    doors: 2,
    mark: 'A14',
  });
  return { f, id: id as string, cab: () => f.model.cabinets[id as string] as Cabinet };
}

const withDetail = (m: Model, viewId: string, detail: Detail): Model => {
  const v = m.views[viewId]!;
  return { ...m, views: { ...m.views, [viewId]: { ...v, local: { ...v.local, detail } } } };
};

const prims = (m: Model, viewId: string, id: string) =>
  drawView(m, viewId).primitives.filter((p) => p.source.elementId === id && p.kind === 'line');

describe(`${N}: pomůcka korpus`, () => {
  it(`${N} 1: korpus 820 × 1500 × 280 se soklem 80 a dvoukřídlými dvířky – dílce a obálka`, () => {
    const { cab } = scene();
    const c = cab();
    expect(c.ifcClass).toBe('IfcFurniture');
    expect(c.mark).toBe('A14');
    expect(c.boards.map((b) => b.name)).toEqual([
      'bok levý',
      'bok pravý',
      'dno',
      'strop',
      'záda',
      'sokl',
      'police 1',
      'police 2',
      'dvířka levá',
      'dvířka pravá',
    ]);
    const box = cabinetBox(c);
    expect([box.dx, box.dz, box.dy]).toEqual([820, 1500, 280]);
    const doors = c.boards.filter((b) => b.role === 'door');
    expect(doors.map((d) => [d.x, d.length, d.z, d.width, d.hinge])).toEqual([
      [0, 408.5, 80, 1420, 'left'],
      [411.5, 408.5, 80, 1420, 'right'],
    ]);
  });

  it(`${N} 2: materiály rolí z knihovny (LTD bílá, dvířka LTD dub dekor), model celistvý`, () => {
    const { f, cab } = scene();
    const c = cab();
    expect(f.model.materials[c.roles.carcass.materialId!]?.name).toBe('LTD bílá');
    expect(f.model.materials[c.roles.door.materialId!]?.name).toBe('LTD dub dekor');
    expect(checkIntegrity(f.model, { errorsOnly: true })).toEqual([]);
  });

  it(`${N} 3: rozměry, které se nevejdou, příkaz odmítne`, () => {
    const f = fixture();
    const r = f.editor.execute('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 30,
      height: 1500,
      depth: 280,
    });
    expect(r.ok).toBe(false);
  });
});

describe(`${N}: půdorys ve třech podrobnostech`, () => {
  it(`${N} 4 (pokyn uživatele 2026-12-11): Projekt (střední) = zjednodušeně obrys a otevírání drobně čárkovaně`, () => {
    const { f, id } = scene();
    const ps = prims(withDetail(f.model, f.viewId, 'medium'), f.viewId, id);
    const roles = ps.map((p) => p.source.role);
    expect(roles.filter((r) => !r.startsWith('otevírání'))).toEqual(['obrys skříně']);
    const swings = ps.filter((p) => p.source.role.startsWith('otevírání'));
    expect(swings).toHaveLength(2);
    for (const s of swings) if (s.kind === 'line') expect(s.stroke.lineType).toBe('dashed-fine');
  });

  it(`${N} 5 (pokyn uživatele 2026-12-11): Studie (hrubá) = podrobně všechny dílce a otevírání`, () => {
    const { f, id, cab } = scene();
    const ps = prims(withDetail(f.model, f.viewId, 'coarse'), f.viewId, id);
    const roles = ps.map((p) => p.source.role);
    expect(roles.filter((r) => r.startsWith('dílec'))).toHaveLength(cab().boards.length);
    expect(roles.filter((r) => r.startsWith('otevírání'))).toHaveLength(2);
    expect(roles).not.toContain('obrys skříně');
  });

  it(`${N} 6: jemná = každý dílec, zakryté shora (dno, sokl, police) čárkovaně`, () => {
    const { f, id, cab } = scene();
    const ps = prims(withDetail(f.model, f.viewId, 'fine'), f.viewId, id);
    const boards = ps.filter((p) => p.source.role.startsWith('dílec'));
    expect(boards).toHaveLength(cab().boards.length);
    const byName = (n: string) => {
      const b = cab().boards.find((x) => x.name === n)!;
      const p = boards.find((x) => x.source.role === `dílec ${b.id}`)!;
      return p.kind === 'line' ? p.stroke.lineType : '';
    };
    const solid = byName('strop');
    expect(['dno', 'sokl', 'police 1'].map(byName).every((t) => t !== solid)).toBe(true);
    expect(['bok levý', 'záda', 'dvířka levá'].map(byName)).toEqual([solid, solid, solid]);
  });
});

describe(`${N}: značka otevírání dvířek jako u oken (pokyn uživatele 2026-12-10)`, () => {
  it(`${N} 7: dvoukřídlá – závěsy u krajů, otevřené křídlo v plné šířce před čelem, oblouček zpět ke středu`, () => {
    const { f, id } = scene();
    const swings = prims(withDetail(f.model, f.viewId, 'medium'), f.viewId, id).filter((p) =>
      p.source.role.startsWith('otevírání'),
    );
    const [l, r] = swings.map((p) => (p.kind === 'line' ? p.points : []));
    // Úhel 0: osa x = šířka, osa y = hloubka dozadu → otevírá se do −y.
    expect(l![0]).toEqual({ x: 0, y: 0 });
    expect(r![0]).toEqual({ x: 820, y: 0 });
    const open = l![1]!;
    expect(Math.hypot(open.x, open.y)).toBeCloseTo(408.5, 3);
    expect(open.y).toBeLessThan(0);
    expect(l![l!.length - 1]!.x).toBeCloseTo(408.5, 3);
    expect(l![l!.length - 1]!.y).toBeCloseTo(0, 3);
    expect(r![r!.length - 1]!.x).toBeCloseTo(411.5, 3);
  });
});

describe(`${N}: osazení, úpravy, 3D`, () => {
  it(`${N} 8: s wallId se skříň postaví zády na líc stěny a natočí podle ní`, () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(4000, 0));
    const [id] = f.run('cabinet.create', {
      wallId: w,
      point: vec(2000, -500),
      width: 800,
      height: 2000,
      depth: 600,
    });
    const c = f.model.cabinets[id!]!;
    const t = f.model.wallTypes[f.wall(w).typeId]!;
    expect(t).toBeDefined();
    // Bod pod stěnou → záda na spodním líci, šířka po stěně, střed šířky v x = 2000.
    const box = cabinetBox(c);
    const a = (c.angle * Math.PI) / 180;
    const backMid = {
      x: c.position.x + Math.cos(a) * (box.dx / 2) - Math.sin(a) * box.dy,
      y: c.position.y + Math.sin(a) * (box.dx / 2) + Math.cos(a) * box.dy,
    };
    expect(backMid.x).toBeCloseTo(2000, 3);
    // Zdivo 300 leží od referenční čáry nahoru (y 0…300): líc u bodu je y = 0, čelo o hloubku níž.
    expect(backMid.y).toBeCloseTo(0, 3);
    expect(c.position.y).toBeCloseTo(-600, 3);
    expect(Math.abs(Math.sin(a))).toBeCloseTo(0, 6);
  });

  it(`${N} 9: zrcadlení skříně prohodí závěsy dvířek a zachová obálku`, () => {
    const { f, id, cab } = scene();
    const before = cab().boards.filter((b) => b.role === 'door');
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(1000, -1000), b: vec(1000, 1000) } });
    const c = cab();
    // Pár dvířek zůstane párem (levé dvířko po zrcadlení = dřívější pravé, závěs u kraje); id přežijí.
    const doors = c.boards.filter((b) => b.role === 'door').sort((p, q) => p.x - q.x);
    expect(doors.map((d) => d.hinge)).toEqual(['left', 'right']);
    expect(doors.map((d) => d.id).sort()).toEqual(before.map((d) => d.id).sort());
    const box = cabinetBox(c);
    expect([box.dx, box.dy]).toEqual([820, 280]);
  });

  it(`${N} 10: 3D – jedno těleso na dílec s materiálem dílce; dvířka ze dřevodekoru`, () => {
    const { f, cab } = scene();
    const s = cabinetSolids(f.model, cab());
    expect(s).toHaveLength(cab().boards.length);
    const door = cab().boards.find((b) => b.role === 'door')!;
    expect(s.find((x) => x.boardId === door.id)?.materialId).toBe(cab().roles.door.materialId);
  });

  it(`${N} 11: smazání skříně a změna rozměrů pomůckou`, () => {
    const { f, id, cab } = scene();
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1200, doors: 1 });
    expect(cabinetBox(cab()).dx).toBe(1200);
    expect(cab().boards.filter((b) => b.role === 'door')).toHaveLength(1);
    f.run('selection.delete', { cabinetIds: [id] });
    expect(f.model.cabinets[id]).toBeUndefined();
  });
});
