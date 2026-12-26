// Řada kusů sestavy (docs/maketa-menu-nabytku.md, etapa 6): kuchyňská linka jedním krokem, nová skříňka do řady, výměna
// kusu se sousedem, míry celé sestavy a pracovní deska na jediné skříňce.
import { describe, expect, it } from 'vitest';
import { cabinetBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { worktopCornerPoints } from '../worktop/corner-points.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { rowWidths } from './row-kinds.ts';
import { straightRow } from './row-shift.ts';
import { rowMembers } from './shared-range.ts';

const M = 'maketa-menu-nabytku 6';

function kitchen(p: Record<string, unknown> = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: { x: 0, y: 20000 } };
  const made = f.run('assembly.createRow', { kind: 'kitchen', ...at, ...p });
  const a = () => f.model.furnitureAssemblies[made[0]!]!;
  const row = () => {
    const low = rowMembers(f.model, a(), 'lower');
    const c = low.find((x) => x.angle === low[0]!.angle)!;
    return straightRow(f.model, a(), c);
  };
  const top = () => Object.values(f.model.worktops)[0]!;
  const span = () => {
    const xs = worktopGeometry(f.model, top())!.outline.flatMap((o) => o.outer.map((q) => q.x));
    return [Math.round(Math.min(...xs)), Math.round(Math.max(...xs))];
  };
  const x = (id: string) => Math.round(f.model.cabinets[id]!.position.x);
  return { f, made, a, row, top, span, x };
}

describe(`${M}: Nový kus › Kuchyňská linka a Šatní stěna`, () => {
  it(`${M}: linka je jedna sestava s deskou ve výšce 900 a horními skříňkami, jeden krok Zpět`, () => {
    const k = kitchen({ width: 3000 });
    expect(k.a().memberIds).toHaveLength(10);
    expect(k.span()).toEqual([0, 3000]);
    expect(Math.round(worktopGeometry(k.f.model, k.top())!.z1)).toBe(900);
    const names = rowMembers(k.f.model, k.a(), 'lower').map((c) => c.name);
    expect(names[1]).toBe('Kuchyňská pod dřez');
    // Horní i spodní stojí zády v jedné rovině.
    const backs = k.a().memberIds.map((id) => {
      const c = k.f.model.cabinets[id]!;
      const b = cabinetBox(c);
      return Math.round(toPlan(cabinetFrame(k.f.model, c), 0, b.y + b.dy).y);
    });
    expect(new Set(backs).size).toBe(1);
    k.f.editor.undo();
    expect(Object.keys(k.f.model.cabinets)).toHaveLength(0);
    expect(Object.keys(k.f.model.worktops)).toHaveLength(0);
  });

  it(`${M}: linka u stěny stojí zády k líci a střed délky je v bodě`, () => {
    const f = fixture();
    const wallId = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const ids = f.run('assembly.createRow', {
      kind: 'kitchen',
      wallId,
      point: { x: 3000, y: -500 },
      width: 1800,
    });
    const back = (id: string) => {
      const c = f.model.cabinets[id]!;
      const b = cabinetBox(c);
      return Math.round(toPlan(cabinetFrame(f.model, c), 0, b.y + b.dy).y);
    };
    // Záda ve stejné rovině jako u jedné skříňky vložené ke stejné stěně.
    const at = { template: 'kitchen-base', wallId, point: { x: 5000, y: -500 } };
    expect(back(ids[1]!)).toBe(back(f.run('cabinet.createFromTemplate', at)[0]!));
    const xs = worktopGeometry(f.model, Object.values(f.model.worktops)[0]!)!.outline[0]!.outer.map(
      (q) => q.x,
    );
    expect([Math.min(...xs), Math.max(...xs)].map(Math.round)).toEqual([2100, 3900]);
  });

  it(`${M}: délka se dělí po 600 mm bez úzkého zbytku, šatní stěna na stejné díly`, () => {
    expect(rowWidths('kitchen', 3000)).toEqual([600, 600, 600, 600, 600]);
    expect(rowWidths('kitchen', 2850)).toEqual([600, 600, 600, 600, 450]);
    expect(rowWidths('kitchen', 2500)).toEqual([600, 600, 600, 350, 350]);
    expect(rowWidths('kitchen', 500)).toEqual([500]);
    expect(rowWidths('wardrobe', 3700)).toEqual([925, 925, 925, 925]);
    const k = kitchen({ kind: 'wardrobe', width: 3700, height: 2400 });
    expect(k.a().memberIds).toHaveLength(4);
    expect(k.a().name).toBe('Šatní stěna');
    expect(Object.keys(k.f.model.worktops)).toHaveLength(0);
  });
});

describe(`${M}: Kusy – pořadí a nová skříňka`, () => {
  it(`${M}: výměna se sousedem nechá konce řady i desku, dřez jde se svou skříňkou`, () => {
    const k = kitchen({ width: 2400, upper: false });
    const [, k1, k2] = k.made as string[];
    k.f.run('cabinet.setCorpus', { cabinetId: k1, width: 600 });
    const w = k.top();
    const [sink] = k.f.run('item.place', {
      template: 'sink',
      mount: { kind: 'face', side: 'top', host: { worktop: w.id, cabinet: k2 }, u: 300, v: 280 },
    });
    k.f.run('worktop.setCorners', { worktopId: w.id, corners: [{ at: { x: 2400, y: 19980 }, radius: 80 }] });
    k.f.run('cutout.add', { worktopId: w.id, shape: 'circle', x: 900, y: 20500, width: 35 });
    const sinkX = () => k.f.model.items[sink!]!.point.x;
    const was = sinkX();
    k.f.run('assembly.moveMember', { assemblyId: k.a().id, memberId: k2, side: 'left' });
    expect([k.x(k2!), k.x(k1!)]).toEqual([0, 600]);
    expect(k.span()).toEqual([0, 2400]);
    expect(sinkX()).toBeCloseTo(was - 600, 3);
    expect(k.top().cutouts!.find((c) => c.shape === 'circle')!.x).toBeCloseTo(300, 3);
    // Zaoblený roh vpravo zůstal.
    const ring = worktopGeometry(k.f.model, k.top())!.outline[0]!.outer;
    expect(ring.length).toBeGreaterThan(4);
    expect(() =>
      k.f.run('assembly.moveMember', { assemblyId: k.a().id, memberId: k2, side: 'left' }),
    ).toThrow(/první zleva/);
  });

  it(`${M}: různě široké kusy si vymění místo a krycí deska od–do drží rozsah`, () => {
    const k = kitchen({ width: 1800, upper: false });
    const [, k1, k2, k3] = k.made as string[];
    k.f.run('assembly.setSize', { assemblyId: k.a().id, width: 2100 });
    expect(k.span()).toEqual([0, 2100]);
    const [part] = k.f.run('assembly.addSharedPart', {
      assemblyId: k.a().id,
      kind: 'strip',
      row: 'lower',
      to: k2,
    });
    k.f.run('assembly.moveMember', { assemblyId: k.a().id, memberId: k3, side: 'left' });
    expect([k.x(k1!), k.x(k3!), k.x(k2!)]).toEqual([0, 600, 1500]);
    expect(k.f.model.cabinets[part!]!.shared!.to).toBe(k3);
  });

  it(`${M}: nová skříňka doprostřed odsune další, prodlouží desku a posune rovný spoj`, () => {
    const k = kitchen({ width: 2400, upper: false });
    const [, k1, k2, k3] = k.made as string[];
    k.f.run('worktop.update', { worktopId: k.top().id, joints: [1800] });
    const [id] = k.f.run('assembly.addCabinet', { assemblyId: k.a().id, nextTo: k2, width: 450 });
    expect([k.x(k1!), k.x(id!), k.x(k3!)]).toEqual([0, 1200, 1650]);
    expect(k.span()).toEqual([0, 2850]);
    expect(k.top().joints).toEqual([2250]);
    const c = k.f.model.cabinets[id!]!;
    expect(c.corpus).toMatchObject({ height: 862, depth: 560, plinth: 100, width: 450 });
    expect(c.mark).toMatch(/\.\d+$/);
    k.f.editor.undo();
    expect(k.span()).toEqual([0, 2400]);
  });

  it(`${M}: nová skříňka vlevo od první a vedle horní; výchozí je vpravo na konci`, () => {
    const k = kitchen({ width: 1800 });
    const first = k.made[1]!;
    const [left] = k.f.run('assembly.addCabinet', { assemblyId: k.a().id, nextTo: first, side: 'left' });
    expect(k.x(left!)).toBe(-600);
    expect(k.span()).toEqual([-600, 1800]);
    const [end] = k.f.run('assembly.addCabinet', { assemblyId: k.a().id });
    expect(k.x(end!)).toBe(1800);
    const upper = k.made[6]!;
    const [up] = k.f.run('assembly.addCabinet', { assemblyId: k.a().id, nextTo: upper });
    expect(k.f.model.cabinets[up!]).toMatchObject({ name: 'Kuchyňská horní', elevation: 1450 });
    expect(k.span()).toEqual([-600, 2400]);
  });

  it(`${M}: kde v cestě stojí druhá řada linky, nová skříňka se odmítne`, () => {
    const k = kitchen({ width: 1800, upper: false });
    const [side] = k.f.run('cabinet.create', {
      ...{ storeyId: k.f.storeyId, point: { x: 1840, y: 20560 }, angle: -90 },
      ...{ width: 600, height: 862, depth: 560, plinth: 100 },
    });
    k.f.run('assembly.addMember', { assemblyId: k.a().id, memberIds: [side] });
    expect(() => k.f.run('assembly.addCabinet', { assemblyId: k.a().id, nextTo: k.made[3] })).toThrow(
      /není místo/,
    );
  });

  it(`${M}: míry celé sestavy – délka, hloubka od zdi a výška desky`, () => {
    const k = kitchen({ width: 1800 });
    k.f.run('assembly.setSize', { assemblyId: k.a().id, width: 1900, depth: 600, height: 920 });
    expect(k.span()).toEqual([0, 1900]);
    const g = worktopGeometry(k.f.model, k.top())!;
    expect(Math.round(g.z1)).toBe(920);
    const ys = g.outline.flatMap((o) => o.outer.map((q) => q.y));
    expect(Math.round(Math.max(...ys))).toBe(20560);
    expect(k.f.model.cabinets[k.made[6]!]!.corpus!.width).toBe(700);
  });
});

describe(`${M}: kontrola rozdílu – rohy desky a horní řada`, () => {
  it(`${M}: zaoblené rohy drží na svém vrcholu po změně délky, hloubky, šířky kusu i po nové skříňce`, () => {
    const k = kitchen({ width: 2400, upper: false });
    const id = k.a().id;
    const list = () => worktopCornerPoints(k.f.model, k.top());
    const right = () =>
      list()
        .filter((c) => c.radius)
        .map((c) => [Math.round(c.at.x), c.radius]);
    // Oba pravé rohy: přední R80, zadní R40.
    const [front, back] = list()
      .filter((c) => c.at.x > 2000)
      .sort((p, q) => p.at.y - q.at.y);
    k.f.run('worktop.setCorners', {
      worktopId: k.top().id,
      corners: [
        { at: front!.at, radius: 80 },
        { at: back!.at, radius: 40 },
      ],
    });
    const both = (x: number) =>
      expect(right().sort((p, q) => p[1]! - q[1]!)).toEqual([
        [x, 40],
        [x, 80],
      ]);
    both(2400);
    k.f.run('assembly.setSize', { assemblyId: id, width: 2600 });
    both(2600);
    k.f.run('assembly.setSize', { assemblyId: id, depth: 620 });
    both(2600);
    k.f.run('assembly.addCabinet', { assemblyId: id });
    both(3200);
    k.f.run('assembly.setSize', { assemblyId: id, memberId: k.made[1], width: 500 });
    both(3100);
    k.f.run('assembly.addCabinet', { assemblyId: id, nextTo: k.made[1], side: 'left' });
    both(3100);
  });

  it(`${M}: horní skříňka jde do horní řady a spodní dolů, ať je vybraný kterýkoli kus`, () => {
    const k = kitchen({ width: 1800 });
    const [low, up] = [k.made[3]!, k.made[6]!];
    const add = (template: string, nextTo?: string) => {
      const [id] = k.f.run('assembly.addCabinet', {
        assemblyId: k.a().id,
        template,
        ...(nextTo && { nextTo }),
      });
      return k.f.model.cabinets[id!]!;
    };
    expect(add('kitchen-upper', low)).toMatchObject({ elevation: 1450, corpus: { depth: 320, plinth: 0 } });
    expect(k.top().cabinetIds).toHaveLength(3);
    expect(add('kitchen-base', up)).toMatchObject({ elevation: 0, corpus: { depth: 560, plinth: 100 } });
    expect(k.top().cabinetIds).toHaveLength(4);
  });

  it(`${M}: linka bez horních skříněk dostane první nad vybraný kus, zády v téže rovině`, () => {
    const k = kitchen({ width: 1800, upper: false });
    const [id] = k.f.run('assembly.addCabinet', {
      ...{ assemblyId: k.a().id, template: 'kitchen-upper', nextTo: k.made[2] },
    });
    const c = k.f.model.cabinets[id!]!;
    expect(c).toMatchObject({ elevation: 1450, corpus: { depth: 320 } });
    expect([k.x(id!), Math.round(c.position.y) + 320]).toEqual([600, 20560]);
    expect(k.top().cabinetIds).toHaveLength(3);
  });

  it(`${M}: výška jedné desky nemění skříňky pod druhou deskou`, () => {
    const k = kitchen({ width: 1800, upper: false });
    const [, a, b, c] = k.made as string[];
    k.f.run('worktop.delete', { worktopIds: [k.top().id] });
    const [work] = k.f.run('worktop.create', { cabinetIds: [a, b] });
    const [bar] = k.f.run('worktop.create', { cabinetIds: [c] });
    k.f.run('assembly.setSize', { assemblyId: k.a().id, worktopId: bar, height: 1100 });
    const z = (id: string) => Math.round(worktopGeometry(k.f.model, k.f.model.worktops[id]!)!.z1);
    expect([z(work!), z(bar!)]).toEqual([900, 1100]);
  });
});

describe(`${M}: pracovní deska na jediné skříňce`, () => {
  it(`${M}: sestava vznikne sama a jeden krok Zpět vrátí obojí`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.createFromTemplate', {
      ...{ template: 'kitchen-base', storeyId: f.storeyId, point: { x: 0, y: 0 } },
    });
    const made = f.run('worktop.create', { cabinetIds: [id], assembly: true });
    expect(made).toHaveLength(2);
    expect(f.model.furnitureAssemblies[made[1]!]!.memberIds).toEqual([id]);
    expect(f.model.worktops[made[0]!]!.cabinetIds).toEqual([id]);
    f.editor.undo();
    expect(Object.keys(f.model.worktops)).toHaveLength(0);
    expect(Object.keys(f.model.furnitureAssemblies)).toHaveLength(0);
  });
});

describe(`${M}: vybraný kus a materiály`, () => {
  it(`${M}: šířka jednoho kusu posune kusy vpravo i konec desky`, () => {
    const k = kitchen({ width: 1800, upper: false });
    const [a, b, c] = k.row().map((r) => r.id) as [string, string, string];
    k.f.run('assembly.setSize', { assemblyId: k.a().id, memberId: b, width: 800 });
    expect([a, b, c].map(k.x)).toEqual([0, 600, 1400]);
    expect(k.span()).toEqual([0, 2000]);
    k.f.run('assembly.setSize', { assemblyId: k.a().id, memberId: b, width: 450 });
    expect(k.span()).toEqual([0, 1650]);
  });

  it(`${M}: materiál čel všech kusů jedním krokem, korpus zůstane`, () => {
    const k = kitchen({ width: 1200 });
    const materialId = Object.keys(k.f.model.materials)[0]!;
    const was = k.f.model;
    k.f.run('assembly.setMaterial', { assemblyId: k.a().id, roles: ['door', 'drawerFront'], materialId });
    const all = k.a().memberIds.map((id) => k.f.model.cabinets[id]!);
    const doors = all.filter((c) => c.boards.some((b) => b.role === 'door'));
    expect(doors.length).toBeGreaterThan(1);
    expect(doors.every((c) => c.roles.door?.materialId === materialId)).toBe(true);
    expect(all.every((c) => c.roles.carcass === was.cabinets[c.id]!.roles.carcass)).toBe(true);
    k.f.editor.undo();
    expect(k.f.model.cabinets).toEqual(was.cabinets);
  });

  it(`${M}: rohy desky ukážou vrchol i dnešní poloměr a jdou poslat do worktop.setCorners`, () => {
    const k = kitchen({ width: 1200, upper: false });
    const list = () => worktopCornerPoints(k.f.model, k.top());
    expect(list()).toHaveLength(4);
    const at = list()[1]!.at;
    k.f.run('worktop.setCorners', { worktopId: k.top().id, corners: [{ at, radius: 80 }] });
    expect(list().map((c) => c.radius)).toEqual([0, 80, 0, 0]);
    expect(list()[1]!.at.x).toBeCloseTo(at.x, 0);
  });
});
