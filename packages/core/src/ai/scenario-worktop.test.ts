// AI scénář – pracovní deska E4e (docs/STAV-nabytek.md, E4e akceptační list 7): jen JSON voláními tři
// kuchyňské skříňky u stěny, deska přes ně (worktop.create), kontrola dotazem worktop.list (obrys, výška,
// kusy), spoj a přesah (worktop.update), dřez s výřezem a ruční výřez (náhled 2), úprava výřezu, výřez
// podle nakresleného tvaru a poloha madla (náhled 3), smazání skříňky.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface WorktopRow {
  id: string;
  mark: string;
  cabinetIds: string[];
  bottom: number;
  top: number;
  pieces: { index: number; length: number; width: number; thickness: number }[];
  outline: { x: number; y: number }[][];
  cutouts?: { id: string; width: number; depth: number; source?: string }[];
}

const P = 'STAV-nabytek E4e';

describe(`AI scénář: ${P} / pracovní deska`, () => {
  it(`${P} 7 / deska přes tři skříňky, spoj, přesah, smazání skříňky`, () => {
    const c = start();
    const [left] = room(c);
    const cabs = [700, 1300, 1900].flatMap((y) =>
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y },
        ...{ width: 600, height: 870, depth: 560, plinth: 100, doors: 1 },
      }),
    );
    const [id] = c.ai.call<string[]>('worktop.create', { cabinetIds: cabs });
    let [w] = c.ai.call<WorktopRow[]>('worktop.list', { worktopId: id });
    expect(w?.mark).toBe('PD1');
    expect([w?.bottom, w?.top]).toEqual([870, 908]);
    expect(w?.pieces.map((p) => [p.length, p.width, p.thickness])).toEqual([[1800, 580, 38]]);

    c.ai.call('worktop.update', { worktopId: id, joints: [1200], overhang: { front: 30 } });
    [w] = c.ai.call<WorktopRow[]>('worktop.list', { worktopId: id });
    expect(w?.pieces.map((p) => [p.length, p.width])).toEqual([
      [1200, 590],
      [600, 590],
    ]);

    // Náhled 2: dřez z šablony na desce udělá výřez sám, ruční kruhový výřez (baterie) přidá cutout.add.
    const pts = must(w?.outline[0]);
    const mid = {
      x: pts.reduce((s, q) => s + q.x, 0) / pts.length,
      y: pts.reduce((s, q) => s + q.y, 0) / pts.length,
    };
    const [sink] = c.ai.call<string[]>('item.place', { template: 'sink', storeyId: c.storeyId, point: mid });
    c.ai.call('cutout.add', { worktopId: id, shape: 'circle', x: mid.x, y: mid.y + 300, width: 35 });
    [w] = c.ai.call<WorktopRow[]>('worktop.list', { worktopId: id });
    expect(w?.cutouts?.map((x) => [x.width, x.depth, x.source ?? null])).toEqual([
      [35, 35, null],
      [560, 460, sink],
    ]);

    // Náhled 3: kruhový výřez zvětší cutout.update; tvar nakreslený 2D kresbou přečte input.shapes a předá
    // jeho id (cutout.addShape › shapeId – tvar nepřekresluje); madla vodorovně nahoře (cabinet.setHandle).
    const [hole] = must(w?.cutouts);
    c.ai.call('cutout.update', { worktopId: id, cutoutId: must(hole).id, width: 50 });
    // Připomínka 2026-12-13 / 2: poloha od hran, ne středem – odstupy přečte cutout.gaps, zadá cutout.place,
    // doladí o rozměr cutout.move (šipky v info boxu).
    const ref = { worktopId: id, cutoutId: must(hole).id };
    c.ai.call('cutout.place', { ...ref, front: 100, left: 200 });
    c.ai.call('cutout.move', { ...ref, right: 10 });
    expect(c.ai.call('cutout.gaps', ref)).toMatchObject({ front: 100, left: 210 });
    const corner = { x: mid.x - 100, y: mid.y - 700 };
    const tri = [corner, { x: corner.x + 200, y: corner.y }, { x: corner.x + 100, y: corner.y + 200 }];
    const shape = { kind: 'polyline', path: { points: tri, bulges: [0, 0, 0], closed: true } };
    c.ai.call('draft.create', { storeyId: c.storeyId, shape });
    const [drawn] = c.ai.call<{ id: string }[]>('input.shapes', { storeyId: c.storeyId, closedOnly: true });
    c.ai.call('cutout.addShape', { worktopId: id, shapeId: must(drawn).id });
    [w] = c.ai.call<WorktopRow[]>('worktop.list', { worktopId: id });
    expect(w?.cutouts?.map((x) => [x.width, x.depth])).toEqual([
      [50, 50],
      [200, 200],
      [560, 460],
    ]);
    c.ai.call('cabinet.setSpace', { cabinetId: must(cabs[0]), path: [], handle: { template: 'handleBar' } });
    c.ai.call('cabinet.setHandle', {
      cabinetId: must(cabs[0]),
      path: [],
      orient: 'horizontal',
      place: 'top',
    });
    // RK2 (připomínka 2026-12-13, 2. kolo): úchytku AI najde v cabinet.parts › handles (kvádr čela); výřez
    // v zádech dá od hran dílce jako v desce (cutout.add na dílec, cutout.place od levé a spodní hrany).
    type Parts = { handles: { frontId: string; box: unknown }[] }[];
    expect(
      must(c.ai.call<Parts>('cabinet.parts', { cabinetId: must(cabs[0]) })[0]).handles.length,
    ).toBeGreaterThan(0);
    const k1 = must(
      c.ai.call<{ boards: { id: string; role: string }[] }[]>('cabinet.list', {
        cabinetId: must(cabs[0]),
      })[0],
    );
    const back = must(k1.boards.find((x) => x.role === 'back'));
    const bh = { cabinetId: must(cabs[0]), boardId: back.id };
    const [bc] = c.ai.call<string[]>('cutout.add', { ...bh, x: 200, y: 200, width: 100, depth: 80 });
    c.ai.call('cutout.place', { ...bh, cutoutId: must(bc), left: 60, front: 120 });
    expect(c.ai.call('cutout.gaps', { ...bh, cutoutId: must(bc) })).toMatchObject({ left: 60, front: 120 });

    c.ai.call('selection.delete', { cabinetIds: [must(cabs[2])] });
    [w] = c.ai.call<WorktopRow[]>('worktop.list', { worktopId: id });
    expect(w?.cabinetIds).toEqual(cabs.slice(0, 2));
  });
});
