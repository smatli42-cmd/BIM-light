// Klik rovnou na desku (docs/maketa-menu-nabytku.md 3.5 a 3.6): plán pod kurzorem a příkaz dají totéž.
import { describe, expect, it } from 'vitest';
import { itemBox, type CabinetFitting } from '../cabinet/fittings.ts';
import { fittingItemBoxes } from '../cabinet/custom-parts.ts';
import { boardBox, cabinetFrame, toLocal } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { FaceSpot } from '../item/face-spot.ts';
import type { MountSide } from '../item/mount-types.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { planBoardJob } from './plan.ts';
import type { BoardJob, JobAim, JobPlan } from './types.ts';
import type { Board } from '../cabinet/types.ts';
import { undersideOf } from './underside.ts';

const T = 'maketa-menu-nabytku 3.6';

function cab(angle = 0) {
  const f = fixture();
  const [id = ''] = f.run('cabinet.create', {
    ...{
      storeyId: f.storeyId,
      point: vec(1000, 2000),
      width: 800,
      height: 2000,
      depth: 600,
      shelves: 1,
      plinth: 80,
    },
  });
  if (angle) f.run('cabinet.update', { cabinetId: id, angle });
  const c = () => f.model.cabinets[id] as Cabinet;
  const gen = (g: string) => c().boards.find((b) => b.gen === g)!;
  const spot = (
    board: string,
    side: MountSide,
    u: number,
    v: number,
    seen: FaceSpot['seen'] = 'both',
  ): FaceSpot => ({
    ...{ host: { board: [id, board] as const }, side, u, v, seen },
  });
  const plan = (j: BoardJob, s: FaceSpot, aim: JobAim = { tol: 0 }) =>
    planBoardJob(f.model, c(), j, s, aim) as JobPlan;
  const click = (p: JobPlan) => f.run(p.command.name, p.command.params);
  const local = (p: JobPlan) => {
    const g = cabinetFrame(f.model, c());
    const pts = p.solids.flat().map((q) => ({ ...toLocal(g, q), z: q.z - g.z0 }));
    const lo = (k: 'x' | 'y' | 'z') => Math.min(...pts.map((q) => q[k]));
    const hi = (k: 'x' | 'y' | 'z') => Math.max(...pts.map((q) => q[k]));
    return {
      x: lo('x'),
      y: lo('y'),
      z: lo('z'),
      dx: hi('x') - lo('x'),
      dy: hi('y') - lo('y'),
      dz: hi('z') - lo('z'),
    };
  };
  return { f, id, c, gen, spot, plan, click, local };
}
const near = (a: object, b: object) => {
  for (const [k, v] of Object.entries(b))
    expect((a as Record<string, number>)[k], k).toBeCloseTo(v as number, 0);
};

describe(`${T}: háčky, lišta, zrcadlo a polička na místo kliknutí`, () => {
  for (const [board, side] of [
    ['side-r', 'right'],
    ['side-l', 'right'],
    ['side-l', 'left'],
    ['back', 'front'],
    ['back', 'back'],
  ] as const)
    it(`${T}: háčky na ${board} ${side} – náhled leží přesně na hotovém kování, i u natočené skříně`, () => {
      const t = cab(30);
      const p = t.plan(
        { kind: 'fitting', fitting: 'hook', count: 3 },
        t.spot(t.gen(board).id, side, 300, 1200),
      );
      expect(p.problem).toBeNull();
      const ghost = t.local(p);
      t.click(p);
      const f = t.c().fittings?.at(-1) as CabinetFitting;
      near(ghost, itemBox(fittingItemBoxes(t.f.model, t.c(), f).flat()));
      // Střed řady je pod kurzorem.
      const k = boardBox(t.gen(board));
      const axis = t.gen(board).orientation === 'side' ? 'y' : 'x';
      expect(ghost[axis] + ghost[axis === 'y' ? 'dy' : 'dx'] / 2).toBeCloseTo(k[axis] + 300, 0);
      expect(ghost.z + ghost.dz / 2).toBeCloseTo(k.z + 1200, 0);
    });

  it(`${T}: zrcadlo a polička na pravý bok zvenku i dovnitř`, () => {
    for (const accessory of ['mirror', 'shelf'] as const)
      for (const side of ['right', 'left'] as const) {
        const t = cab();
        const p = t.plan(
          { kind: 'accessory', accessory, width: 300 },
          t.spot(t.gen('side-r').id, side, 250, 900),
        );
        const ghost = t.local(p);
        const [made] = t.click(p);
        near(ghost, boardBox(t.c().boards.find((b) => b.id === made)!));
        expect(ghost.y + ghost.dy / 2).toBeCloseTo(250, 0);
      }
  });

  it(`${T}: psaná čísla zleva a shora mají přednost, přichytí se na osu desky`, () => {
    const t = cab();
    const j: BoardJob = { kind: 'fitting', fitting: 'hangerRail', length: 300 };
    const s = t.spot(t.gen('back').id, 'front', 385, 1200);
    const free = t.plan(j, s, { tol: 20 });
    expect(free.label).toContain('osa');
    const typed = t.plan(j, s, { tol: 20, left: 100, top: 200 });
    expect(typed.spans.map((x) => Math.round(x.mm))).toEqual([100, 200]);
  });

  it(`${T}: háčky mají zadaný počet (bez zadání tři), lišta se zkrátí na desku kratší než ona`, () => {
    const t = cab();
    const back = () => t.spot(t.gen('back').id, 'front', 385, 1200);
    const params = (j: BoardJob) => t.plan(j, back()).command.params;
    expect(params({ kind: 'fitting', fitting: 'hook' })).toMatchObject({ count: 3 });
    expect(params({ kind: 'fitting', fitting: 'hook', count: 5 })).toMatchObject({ count: 5 });
    const rail = (length: number) => params({ kind: 'fitting', fitting: 'hangerRail', length })['length'];
    expect(rail(300)).toBe(300);
    expect(rail(5000)).toBe(t.gen('back').length - 100);
  });

  it(`${T}: na nesprávnou desku plán řekne důvod a nic nespustí`, () => {
    const t = cab();
    const shelf = t.c().boards.find((b) => b.role === 'shelfAdjustable')!;
    const hook = t.plan({ kind: 'fitting', fitting: 'hook' }, t.spot(shelf.id, 'top', 100, 100));
    expect(hook.problem).toContain('svislou');
    const bracket = t.plan({ kind: 'fitting', fitting: 'bracket' }, t.spot(t.gen('back').id, 'front', 1, 1));
    expect(bracket.problem).toContain('vodorovnou');
  });
});

describe('maketa-menu-nabytku 3.5: vzor na celou desku', () => {
  it('maketa-menu-nabytku 3.5: vzor, pěna a odsazení na straně pod kurzorem, náhled sedí', () => {
    const t = cab();
    const j: BoardJob = { kind: 'soft', template: 'upholstery-diamonds', thickness: 60, inset: { left: 20 } };
    const p = t.plan(j, t.spot(t.gen('side-r').id, 'right', 10, 10));
    const ghost = t.local(p);
    t.click(p);
    const f = t.c().fittings?.at(-1) as CabinetFitting;
    expect(f).toMatchObject({ kind: 'upholstery', side: 'right', thickness: 60, inset: { left: 20 } });
    const box = itemBox(fittingItemBoxes(t.f.model, t.c(), f).flat());
    near({ ...ghost, dx: 0 }, { ...box, dx: 0 });
    expect(p.fields).toHaveLength(1);
    // Druhé na tutéž stranu nejde, na druhou ano.
    expect(t.plan(j, t.spot(t.gen('side-r').id, 'right', 10, 10)).problem).toContain('druhou stranu');
    expect(t.plan(j, t.spot(t.gen('side-r').id, 'left', 10, 10)).problem).toBeNull();
  });

  it('maketa-menu-nabytku 3.5: vodorovná deska viděná z hrany se čalouní shora', () => {
    const t = cab();
    const p = t.plan(
      { kind: 'soft', template: 'upholstery-plain' },
      t.spot(t.gen('bottom').id, 'bottom', 9, 9, 'u'),
    );
    expect(p.command.params).toMatchObject({ side: 'top' });
  });
});

describe('maketa-menu-nabytku 3.3: výřez a podpěra', () => {
  it('maketa-menu-nabytku 3.3: výřez má střed pod kurzorem a drží od hran psanou mírou', () => {
    const t = cab();
    const j: BoardJob = { kind: 'cutout', shape: 'rect', width: 200, depth: 100, radius: 10 };
    const back = () => t.gen('back');
    t.click(t.plan(j, t.spot(back().id, 'front', 300, 700)));
    expect(back().cutouts).toMatchObject([{ x: 300, y: 700, width: 200, depth: 100, radius: 10 }]);
    t.click(t.plan(j, t.spot(back().id, 'front', 300, 700), { tol: 5, left: 50, top: 50 }));
    expect(back().cutouts?.[1]).toMatchObject({ x: 150, y: back().width - 100 });
    const round: BoardJob = { kind: 'cutout', shape: 'circle', width: 60, depth: 60, radius: 0 };
    t.click(t.plan(round, t.spot(t.gen('side-r').id, 'right', 100, 400)));
    expect(t.gen('side-r').cutouts).toMatchObject([{ shape: 'circle', x: 100, y: 400, width: 60 }]);
  });

  it('maketa-menu-nabytku 3.3: výřez se středem mimo desku program odmítne na každé straně, uvnitř ne', () => {
    const t = cab();
    const b = t.gen('back');
    const j: BoardJob = { kind: 'cutout', shape: 'rect', width: 200, depth: 100, radius: 0 };
    const problem = (u: number, v: number) => t.plan(j, t.spot(b.id, 'front', u, v)).problem;
    expect(problem(b.length / 2, b.width / 2)).toBeNull();
    for (const [u, v] of [
      [-10, 700],
      [b.length + 10, 700],
      [300, -10],
      [300, b.width + 10],
    ] as const)
      expect(problem(u, v), `${u} × ${v}`).toContain('mimo desku');
  });

  it('maketa-menu-nabytku 3.3: trojúhelníková podpěra stojí pod deskou u zadní hrany a je ve výpisu', () => {
    const t = cab();
    const shelf = t.c().boards.find((b) => b.role === 'shelfAdjustable')!;
    const p = t.plan({ kind: 'support', depth: 250, height: 200 }, t.spot(shelf.id, 'bottom', 200, 100));
    const ghost = t.local(p);
    const [made] = t.click(p);
    const b = t.c().boards.find((x) => x.id === made)!;
    near(ghost, boardBox(b));
    expect(b.z + b.width).toBeCloseTo(shelf.z, 0);
    expect(b.y + b.length).toBeCloseTo(shelf.y + shelf.width, 0);
    expect(b.outline).toBeDefined();
  });
});

describe('maketa-menu-nabytku 3.1: kolečka a nožky pod dno', () => {
  it('maketa-menu-nabytku 3.1: sokl nahradí kolečka, celková výška zůstane; nožky je vymění, none odebere', () => {
    const t = cab();
    const top = () => t.c().elevation + (t.c().corpus?.height ?? 0);
    t.f.run('cabinet.setUnderside', { cabinetId: t.id, kind: 'caster' });
    expect(undersideOf(t.c())).toMatchObject({ kind: 'caster', height: 75, count: 4 });
    expect(t.c().boards.some((b) => b.role === 'plinth')).toBe(false);
    expect([t.c().elevation, top()]).toEqual([75, 2000]);
    t.f.run('cabinet.setUnderside', { cabinetId: t.id, kind: 'foot', height: 120, count: 6 });
    expect(undersideOf(t.c())).toMatchObject({ kind: 'foot', height: 120, count: 6 });
    expect([t.c().elevation, top(), t.c().fittings?.length]).toEqual([120, 2000, 1]);
    t.f.run('cabinet.setUnderside', { cabinetId: t.id, kind: 'none' });
    expect([t.c().elevation, top(), undersideOf(t.c())]).toEqual([0, 2000, null]);
  });

  it('maketa-menu-nabytku 3.1: ruční deska, háčky, výřez a zamčený bok zůstanou nad podlahou, kde byly', () => {
    const t = cab();
    const by = (test: (b: Board) => boolean) => t.c().boards.find(test) as Board;
    const left = by((b) => b.name === 'bok levý');
    const run = (name: string, p: object) => t.f.run(name, { cabinetId: t.id, ...p });
    run('cabinet.addAccessory', { kind: 'mirror', host: left.id, side: 'left', height: 600, x: 80, z: 900 });
    run('cabinet.addFitting', { kind: 'hook', host: left.id, side: 'left', count: 2, x: 80, z: 1700 });
    run('cutout.add', { boardId: left.id, shape: 'circle', x: 200, y: 500, width: 60 });
    run('cabinet.setBoard', { boardId: left.id, length: left.length - 20 });
    const mount = { kind: 'face', host: { board: [t.id, left.id] }, side: 'left', u: 200, v: 1300 };
    const params = { width: 300, height: 300 };
    const [panel] = t.f.run('item.place', { template: 'cushionPanel', mount, params }) as [string];
    const state = () => {
      const [c, side] = [t.c(), by((b) => b.id === left.id)];
      const up = c.elevation;
      return {
        mirror: up + by((b) => b.role === 'mirror').z,
        hook: up + (c.fittings?.find((f) => f.kind === 'hook')?.z ?? NaN),
        cut: up + side.z + (side.cutouts?.[0]?.y ?? NaN),
        top: up + side.z + side.width,
        panel: up + side.z + ((t.f.model.items[panel]?.mount as { v?: number } | undefined)?.v ?? NaN),
      };
    };
    const before = state();
    run('cabinet.setUnderside', { kind: 'caster', height: 75 });
    expect(state()).toEqual(before);
    expect(by((b) => b.id === left.id)).toMatchObject({ locked: true, z: 0, width: 1925 });
    run('cabinet.setUnderside', { kind: 'none' });
    expect(state()).toEqual(before);
    expect(by((b) => b.id === left.id)).toMatchObject({ z: 0, width: 2000 });
  });

  it('maketa-menu-nabytku 3.1: police posazená těsně pod strop zůstane ve výšce i na nožkách', () => {
    const t = cab();
    const [shelf] = t.f.run('cabinet.addInside', {
      ...{ cabinetId: t.id, kind: 'shelf', point: { x: 400, z: 1930 } },
    }) as [string];
    const at = () => {
      const b = t.c().boards.find((x) => x.id === shelf);
      return [b?.locked, Math.round(t.c().elevation + (b?.z ?? NaN))];
    };
    const before = at();
    expect(before).toEqual([true, 1914]);
    t.f.run('cabinet.setUnderside', { cabinetId: t.id, kind: 'foot', height: 120 });
    expect(at()).toEqual(before);
  });

  it('maketa-menu-nabytku 3.1: skříň na společném soklu sestavy kolečka nedostane a program řekne proč', () => {
    const t = cab();
    const [two] = t.f.run('cabinet.create', {
      ...{
        storeyId: t.c().storeyId,
        point: { x: 800, y: 0 },
        width: 800,
        height: 2000,
        depth: 600,
        plinth: 80,
      },
    }) as [string];
    const [a] = t.f.run('assembly.create', { memberIds: [t.id, two] }) as [string];
    t.f.run('assembly.addSharedPart', { assemblyId: a, kind: 'plinth' });
    const run = () => t.f.run('cabinet.setUnderside', { cabinetId: t.id, kind: 'caster' });
    expect(run).toThrow(/společném soklu/);
  });
});

describe('maketa-menu-nabytku 3.4 a 3.6: co klik nesmí udělat a náhled vlastního tvaru', () => {
  it('maketa-menu-nabytku 3.4: podpěra pod dnem se nezapustí do podlahy', () => {
    const t = cab();
    const at = t.spot(t.gen('bottom').id, 'bottom', 300, 200);
    const p = t.plan({ kind: 'support', depth: 250, height: 250 }, at);
    expect(p.problem).toMatch(/jen 80 mm/);
    expect(t.plan({ kind: 'support', depth: 250, height: 80 }, at).problem).toBeNull();
  });

  it('maketa-menu-nabytku 3.6: náhled ohýbané konzole má její tvar, ne konzoli L', () => {
    const t = cab();
    const shelf = t.c().boards.find((b) => b.role === 'shelfAdjustable')!;
    const at = t.spot(shelf.id, 'bottom', 200, 100);
    const p = t.plan({ kind: 'fitting', fitting: 'bracket', template: 'bent-bracket' }, at);
    const plain = t.plan({ kind: 'fitting', fitting: 'bracket' }, at);
    const ghost = t.local(p);
    expect(ghost).not.toEqual(t.local(plain));
    t.click(p);
    const f = t.c().fittings!.at(-1)!;
    const all = fittingItemBoxes(t.f.model, t.c(), f).flat();
    near(ghost, {
      x: Math.min(...all.map((k) => k.x)),
      z: Math.min(...all.map((k) => k.z)),
      dx: Math.max(...all.map((k) => k.x + k.dx)) - Math.min(...all.map((k) => k.x)),
      dz: Math.max(...all.map((k) => k.z + k.dz)) - Math.min(...all.map((k) => k.z)),
    });
  });

  it('maketa-menu-nabytku 3.6: na zrcadlo polička ani háčky nejdou', () => {
    const t = cab();
    const side = t.gen('side-l').id;
    const [mirror] = t.f.run('cabinet.addAccessory', {
      ...{ cabinetId: t.id, kind: 'mirror', host: side, side: 'left' },
    }) as [string];
    const at = t.spot(mirror, 'left', 100, 100);
    expect(t.plan({ kind: 'accessory', accessory: 'shelf', depth: 200 }, at).problem).toMatch(/zrcadlo/);
    expect(t.plan({ kind: 'fitting', fitting: 'hook' }, at).problem).toMatch(/zrcadlo/);
  });

  it('maketa-menu-nabytku 2, etapa 7: LED pásek pod policí i na boku – náhled leží na hotovém pásku, na zrcadlo nejde', () => {
    const t = cab();
    const shelf = t.c().boards.find((b) => b.role === 'shelfAdjustable')!.id;
    const side = t.gen('side-l').id;
    for (const [board, at] of [
      [shelf, 'bottom'],
      [side, 'right'],
    ] as const) {
      const p = t.plan({ kind: 'fitting', fitting: 'led' }, t.spot(board, at, 200, 100));
      expect(p.problem).toBeNull();
      t.click(p);
      const f = t.c().fittings!.at(-1)!;
      expect(f).toMatchObject({ kind: 'led', host: board });
      const [box] = fittingItemBoxes(t.f.model, t.c(), f).flat();
      near(t.local(p), { x: box!.x, y: box!.y, z: box!.z, dx: box!.dx, dy: box!.dy, dz: box!.dz });
    }
    const edge = t.plan({ kind: 'fitting', fitting: 'led' }, t.spot(side, 'left', 0, 100, 'v'));
    expect(edge.command.params).toMatchObject({ side: 'right' });
    const [mirror] = t.f.run('cabinet.addAccessory', {
      ...{ cabinetId: t.id, kind: 'mirror', host: side, side: 'left' },
    }) as [string];
    const on = t.spot(mirror, 'left', 100, 100);
    expect(t.plan({ kind: 'fitting', fitting: 'led' }, on).problem).toMatch(/zrcadlo/);
  });
});
