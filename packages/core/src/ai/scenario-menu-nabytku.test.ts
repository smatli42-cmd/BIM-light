// AI scénář – levý panel nábytku, etapa 1 (docs/maketa-menu-nabytku.md): co jde v panelu obrázkem a klikem, jde stejně
// jedním příkazem: cabinet.addInside, cabinet.equalizeSpaces, cabinet.joinSpaces, cabinet.setSpaceSize.
// Rychlé skládání klikem na ikonu (pokyn uživatele 2026-12-27) = cabinet.stepInside.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'maketa-menu-nabytku 1.3';
const E3 = 'maketa-menu-nabytku 3.4–3.6';

interface Row {
  id: string;
  boards: { id: string; role: string; orientation: string; x: number; z: number; thickness: number }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: tři pole, deska vlevo od příčky, police v části šířky, dvě tyče, srovnat, sloučit`, () => {
    const c = start();
    const [left] = room(c);
    const cabinetId = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y: 1500 },
        ...{ width: 2400, height: 2200, depth: 600 },
      })[0],
    );
    const boards = () => must(c.ai.call<Row[]>('cabinet.list', { cabinetId })[0]).boards;
    const add = (kind: string, x: number, z: number, more: Record<string, unknown> = {}) =>
      c.ai.call<string[]>('cabinet.addInside', { cabinetId, kind, point: { x, z }, ...more });
    const count = () => boards().length;

    // Víc naráz: dvě příčky = tři stejná pole.
    const dividers = add('several', 1200, 1000, { count: 2, dir: 'cols' });
    expect(dividers.length).toBe(2);
    const divider = must(boards().find((b) => b.id === dividers[0]));

    // Deska vlevo od příčky má střed v kliknuté výšce a dotýká se jen levé strany.
    const [shelfId] = add('boardLeft', 600, 900, { boardId: divider.id });
    const shelf = must(boards().find((b) => b.id === shelfId));
    expect(shelf.z + shelf.thickness / 2).toBe(900);
    expect(shelf.x).toBeLessThan(divider.x);

    // Police jen v části šířky a dvě tyče v pravém poli.
    expect(add('shortShelf', 1200, 1200).length).toBe(1);
    expect(add('railPair', 2000, 1000).length).toBe(2);

    // Srovnat celou řadu, sloučit přes kliknutou příčku (zmizí jen ona).
    c.ai.call('cabinet.setSpaceSize', { cabinetId, path: [0], size: 500 });
    c.ai.call('cabinet.equalizeSpaces', { cabinetId, path: [] });
    const before = count();
    c.ai.call('cabinet.joinSpaces', { cabinetId, boardId: dividers[1] });
    expect(count()).toBe(before - 1);
  });

  it('pokyn uživatele 2026-12-27 / rychlé skládání 9: krok za krokem jako klik na ikonu, ubrání zpět', () => {
    const c = start();
    const [left] = room(c);
    const cabinetId = must(
      c.ai.call<string[]>('cabinet.create', {
        ...{ wallId: left, point: { x: 200, y: 1500 }, shelves: 0, doors: 0 },
        ...{ width: 2000, height: 2200, depth: 600 },
      })[0],
    );
    type Spaces = { spaces: { path: number[]; width: number; shelves: number }[] };
    const spaces = () => c.ai.call<Spaces>('cabinet.spaces', { cabinetId }).spaces;
    const step = (kind: string, more: Record<string, unknown> = {}) =>
      c.ai.call('cabinet.stepInside', { cabinetId, kind, ...more });
    for (let i = 0; i < 3; i++) step('divider');
    expect(spaces().map((s) => s.path)).toEqual([[0], [1], [2], [3]]);
    const widths = spaces().map((s) => s.width);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    step('shelf', { paths: [[0], [1]] });
    step('divider', { remove: true });
    expect(spaces().map((s) => s.shelves)).toEqual([1, 1, 0]);
  });

  it(`${E3}: háčky na bok, podpěra, výřez, kolečka a čalounění jedním příkazem jako klik v menu`, () => {
    const c = start();
    const [left] = room(c);
    const cabinetId = must(
      c.ai.call<string[]>('cabinet.create', {
        ...{ wallId: left, point: { x: 200, y: 1500 } },
        ...{ width: 900, height: 2000, depth: 500, plinth: 80 },
      })[0],
    );
    const boards = () => must(c.ai.call<Row[]>('cabinet.list', { cabinetId })[0]).boards;
    const [shelfId] = c.ai.call<string[]>('cabinet.addInside', {
      ...{ cabinetId, kind: 'fixedShelf', point: { x: 450, z: 1200 } },
    });
    const side = must(boards().find((b) => b.orientation === 'side'));
    const shelf = must(boards().find((b) => b.id === shelfId));
    c.ai.call('cabinet.addFitting', {
      ...{ cabinetId, kind: 'hook', host: side.id, side: 'left', count: 3, x: 80, z: 1600 },
    });
    c.ai.call('cabinet.addAccessory', {
      ...{ cabinetId, kind: 'mirror', host: side.id, side: 'left', width: 300, height: 700, x: 100, z: 700 },
    });
    c.ai.call('cabinet.addFitting', {
      ...{ cabinetId, kind: 'upholstery', host: side.id, side: 'right', thickness: 40 },
      part: { template: 'upholstery-channels-v' },
    });
    c.ai.call('cutout.add', { cabinetId, boardId: shelf.id, shape: 'circle', x: 100, y: 100, width: 60 });
    c.ai.call('cabinet.addBoard', {
      ...{ cabinetId, role: 'carcass', name: 'podpěra', orientation: 'side', triangle: 'top-right' },
      ...{ x: 440, y: 200, z: shelf.z - 250, length: 250, width: 250 },
    });
    const n = boards().length;
    c.ai.call('cabinet.setUnderside', { cabinetId, kind: 'caster', height: 75 });
    // Sokl zmizel, zrcadlo a podpěra zůstaly.
    expect(boards().length).toBe(n - 1);
    expect(boards().map((b) => b.role)).toContain('mirror');
    expect(boards().map((b) => b.role)).not.toContain('plinth');
  });
});
