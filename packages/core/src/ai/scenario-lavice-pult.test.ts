// AI scénář – nové kusy a doplňky na bok (kontrola-menu 5, maketa-menu-nabytku 5–6): „udělej lavici 1600 s opěrákem,
// na bok skříně dej tři háčky“, recepční pult, police na konzolích a tvar desky stolu; jen JSON volání a dotazy.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'kontrola-menu 5';

interface Kit {
  id: string;
  kind: string;
  width: number;
  seatHeight?: number;
  backrest?: boolean;
  workHeight?: number;
  ledgeHeight?: number;
}
interface Fit {
  cabinets: { fittings: { id: string; kind: string; side?: string; items: unknown[] }[] }[];
}

describe(`AI scénář: ${P} / lavice, pult a doplňky na bok`, () => {
  it(`${P}: „udělej lavici 1600 s opěrákem, na bok skříně dej tři háčky“`, () => {
    const c = start();
    const [left] = room(c);
    const at = { wallId: left, point: { x: 200, y: 1000 } };
    const make = (p: object) => must(c.ai.call<string[]>('cabinet.createFromTemplate', p)[0]);
    const bench = make({ ...at, template: 'bench', width: 1600, backrest: true });
    const kit = (cabinetId: string) => must(c.ai.call<Kit[]>('cabinet.kit', { cabinetId })[0]);
    expect(kit(bench)).toMatchObject({ kind: 'bench', width: 1600, seatHeight: 450, backrest: true });

    const robe = make({ ...at, point: { x: 200, y: 2600 }, template: 'wardrobe' });
    const parts = c.ai.call<{ id: string; boards: { id: string; name: string }[] }[]>('cabinet.list', {});
    const side = must(must(parts.find((x) => x.id === robe)).boards.find((b) => b.name === 'bok pravý'));
    const hooks = { kind: 'hook', host: side.id, side: 'right', count: 3, z: 1500 };
    c.ai.call('cabinet.addFitting', { cabinetId: robe, ...hooks });
    const fit = must(c.ai.call<Fit>('cabinet.fittings', { cabinetId: robe }).cabinets[0]);
    expect(fit.fittings).toMatchObject([{ kind: 'hook', side: 'right' }]);
    expect(must(fit.fittings[0]).items).toHaveLength(3);
    c.ai.call('cabinet.addAccessory', { cabinetId: robe, kind: 'mirror', host: side.id, side: 'right' });

    // Bez opěráku, delší; pult s vyšší návštěvnickou deskou; police na konzolích.
    c.ai.call('cabinet.setKit', { cabinetId: bench, width: 1800, backrest: false });
    expect(kit(bench)).toMatchObject({ width: 1800, backrest: false, seatHeight: 450 });
    const free = { storeyId: c.storeyId, point: { x: 1500, y: 1000 } };
    const desk = make({ ...free, template: 'counter', width: 2000, ledgeHeight: 1150 });
    expect(kit(desk)).toMatchObject({ kind: 'counter', workHeight: 750, ledgeHeight: 1150 });
    make({ ...at, point: { x: 200, y: 1000 }, template: 'shelf-wall', width: 1200 });

    // Stůl se zaoblenými rohy: širší deska zaoblení neztratí.
    const [table] = c.ai.call<string[]>('cabinet.createTable', {
      ...free,
      ...{ point: { x: 1500, y: 2600 }, width: 1400, depth: 700, height: 750, shape: 'rounded', radius: 100 },
    });
    c.ai.call('cabinet.setTable', { cabinetId: table, width: 1600, topThickness: 30 });
    const got = c.ai.call<{ tables: { top: object }[] }>('cabinet.table', { cabinetId: table });
    expect(must(got.tables[0]).top).toMatchObject({ shape: 'rounded', radius: 100, thickness: 30 });
  });

  it('maketa-menu-nabytku 5: „vestavěná skříň s posuvnými dveřmi 2400, uložená komoda znovu v jiné šířce“', () => {
    const c = start();
    const at = { storeyId: c.storeyId, point: { x: 1500, y: 1000 } };
    const size = (id: string) => {
      const got = c.ai.call<{ id: string; size: { width: number; height: number } }[]>('cabinet.list', {});
      const k = must(got.find((x) => x.id === id)).size;
      return [k.width, k.height];
    };
    const make = (p: object) => must(c.ai.call<string[]>('cabinet.createFromTemplate', { ...at, ...p })[0]);
    const slide = make({ template: 'sliding', width: 2400 });
    expect(size(slide)).toEqual([2400, 2400]);
    const chest = make({ template: 'chest' });
    const typeId = must(c.ai.call<string[]>('cabinetType.save', { cabinetId: chest, name: 'Komoda' })[0]);
    const again = c.ai.call<string[]>('cabinetType.place', { ...at, typeId, width: 1300, height: 700 });
    expect(size(must(again[0]))).toEqual([1300, 700]);
  });
});
