// AI scénář – levý panel nábytku, etapa 1 (docs/maketa-menu-nabytku.md): co jde v panelu obrázkem a klikem, jde stejně
// jedním příkazem: cabinet.addInside, cabinet.equalizeSpaces, cabinet.joinSpaces, cabinet.setSpaceSize.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'maketa-menu-nabytku 1.3';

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
});
