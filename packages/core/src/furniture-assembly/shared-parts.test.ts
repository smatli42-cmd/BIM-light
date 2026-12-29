// Společné díly sestavy A5c (akceptační list A5c v STAV-nabytek-atyp, Rozhodl Code A5c-1 až A5c-6).
import { describe, expect, it } from 'vitest';
import { cabinetBox } from '../cabinet/frame.ts';
import { boardMaterialId } from '../cabinet/materials.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

const N = 'A5c akceptační list';
const LOW = { width: 600, height: 870, depth: 560, plinth: 100 };
const HIGH = { width: 600, height: 700, depth: 350, elevation: 1500 };

/** Linka: 4 spodní a 4 horní skříňky v jedné sestavě, daleko od stěn. */
function kitchen() {
  const f = fixture();
  const cab = (x: number, s: Record<string, unknown>) =>
    f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 20000 }, ...s })[0]!;
  const low = [0, 600, 1200, 1800].map((x) => cab(x, LOW));
  const high = [0, 600, 1200, 1800].map((x) => cab(x, HIGH));
  const [aid] = f.run('assembly.create', { memberIds: [...low, ...high] });
  return { f, low, high, aid: aid! };
}
const part = (f: Fixture, id: string): Cabinet => f.model.cabinets[id]!;
const box = (f: Fixture, id: string) => cabinetBox(part(f, id));
const gens = (c: Cabinet) => c.boards.map((b) => b.gen).sort();
const add = (f: Fixture, p: Record<string, unknown>) => f.run('assembly.addSharedPart', p)[0]!;
const errors = (f: Fixture) => checkIntegrity(f.model).filter((x) => x.severity === 'error');

describe(`${N} 1: krycí deska`, () => {
  it(`${N} 1: 18 mm na horních skříňkách s přesahem 20; rozšíření kusu 600 → 800 ji prodlouží o 200`, () => {
    const { f, high, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'topCover' });
    expect(part(f, id).elevation).toBeCloseTo(2200, 6);
    const k = box(f, id);
    expect([k.dx, k.dy, k.dz]).toEqual([2400, 370, 18]);
    expect(part(f, id).mark).toBe('A03.S1');
    f.run('cabinet.setCorpus', { cabinetId: high[1], width: 800 });
    f.run('cabinet.update', { cabinetId: high[2], position: { x: 1400, y: 20000 } });
    f.run('cabinet.update', { cabinetId: high[3], position: { x: 2000, y: 20000 } });
    expect(box(f, id).dx).toBeCloseTo(2600, 6);
    expect(errors(f)).toEqual([]);
  });
});

describe(`${N} 2: sokl`, () => {
  it(`${N} 2: 16 mm, výška z nožek kusů, zapuštěný 50; vlastní sokly zmizí a po smazání se vrátí`, () => {
    const { f, low, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'plinth' });
    const main = part(f, id).boards.find((b) => b.gen === 'shared:plinth')!;
    expect([main.length, main.width, main.thickness]).toEqual([2400, 100, 16]);
    expect(part(f, id).elevation).toBeCloseTo(0, 6);
    for (const c of low) expect(part(f, c).boards.some((b) => b.gen === 'plinth')).toBe(false);
    f.run('assembly.removeSharedPart', { ids: [id] });
    for (const c of low) expect(part(f, c).boards.some((b) => b.gen === 'plinth')).toBe(true);
  });

  it('revize 2026-12-24 RD-64: kóta k vlastnímu soklu skříňky zmizí se soklem, nezůstane viset', () => {
    const { f, low, aid } = kitchen();
    const [sectionId] = f.run('section.create', { start: { x: -500, y: 20300 }, end: { x: 3000, y: 20300 } });
    const ref = (cabinetId = '') => {
      const boardId = part(f, cabinetId).boards.find((b) => b.gen === 'plinth')?.id;
      return { kind: 'board', cabinetId, boardId, edge: 'top' };
    };
    f.run('levelDim.create', { sectionId, ref: ref(low[0]), at: 300 });
    expect(Object.keys(f.model.levelDims)).toHaveLength(1);
    add(f, { assemblyId: aid, kind: 'plinth' });
    expect(Object.keys(f.model.levelDims)).toHaveLength(0);
    expect(errors(f)).toEqual([]);
  });

  it(`${N} 2: zapuštěný sokl končí v líci boku, vratky na přání; výpis má sokl jako jeden kus`, () => {
    const { f, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'plinth' });
    // navrh-nozky S8: kolem boku jde sám jen předsazený sokl a sokl na nožkách.
    expect(gens(part(f, id))).toEqual(['shared:plinth']);
    f.run('assembly.updateSharedPart', { id, returns: 'both' });
    expect(gens(part(f, id))).toEqual(['shared:plinth', 'shared:plinth-l', 'shared:plinth-r']);
    const [sid] = f.run('schedule.create', { source: 'furniture', name: 'Výpis' });
    const rows = computeSchedule(f.model, f.model.schedules[sid!]!).rows.filter((r) => r.kind === 'item');
    expect(rows.filter((r) => r.cells.mark === 'A03.S1')).toHaveLength(1);
  });
});

describe(`${N} 3–5: krycí bok, záda, lišta`, () => {
  it(`${N} 3: krycí bok vpravo od podlahy po vršek horních skříněk, hloubka nejhlubšího kusu`, () => {
    const { f, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'sideCover' });
    const k = box(f, id);
    expect(part(f, id).elevation).toBeCloseTo(0, 6);
    expect(k.dz).toBeCloseTo(2200, 6);
    expect(k.dx).toBe(18);
    expect(k.dy).toBeGreaterThanOrEqual(560);
  });

  it(`${N} 4: krycí záda od podlahy po vršek kusů přes celou délku`, () => {
    const { f, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'backCover', row: 'lower' });
    const k = box(f, id);
    expect([k.dx, k.dy, k.dz]).toEqual([2400, 18, 870]);
  });

  it(`${N} 5: lišta pod horními skříňkami 40 × 18 v líci čel`, () => {
    const { f, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'strip' });
    const k = box(f, id);
    expect([k.dx, k.dy, k.dz]).toEqual([2400, 18, 40]);
    expect(part(f, id).elevation).toBeCloseTo(1460, 6);
  });
});

describe(`${N} 6: čalouněná lavice`, () => {
  it(`${N} 6: sedák přes 3 truhlíky – podklad 18 + pěna 60, opěrák nad ním, výpis pro čalouníka`, () => {
    const f = fixture();
    const box3 = [0, 600, 1200].map(
      (x) =>
        f.run('cabinet.create', {
          storeyId: f.storeyId,
          point: { x, y: 20000 },
          width: 600,
          depth: 450,
          height: 400,
        })[0]!,
    );
    const [aid] = f.run('assembly.create', { memberIds: box3, name: 'Lavice' });
    const seat = add(f, { assemblyId: aid, kind: 'seat' });
    const back = add(f, { assemblyId: aid, kind: 'backrest' });
    const s = part(f, seat);
    expect(s.elevation).toBeCloseTo(400, 6);
    expect(box(f, seat).dz).toBeCloseTo(78, 6);
    const foam = s.boards.find((b) => b.gen === 'shared:seat-foam')!;
    expect(f.model.materials[foam.materialId!]!.name).toBe('Pěna PUR čalounická');
    expect(part(f, back).elevation).toBeCloseTo(478, 6);
    const [sid] = f.run('schedule.create', { source: 'furniture', name: 'Výpis' });
    const names = computeSchedule(f.model, f.model.schedules[sid!]!).rows.map((r) => String(r.cells.name));
    expect(names.find((n) => n.startsWith('Čalouněný sedák'))).toMatch(
      /podklad 1800 × \d+ × 18, pěna 60, potah [\d,]+ m², R20/,
    );
    expect(errors(f)).toEqual([]);
  });
});

describe(`${N} 7: rozsah a odsazení`, () => {
  it(`${N} 7: rozsah od–do a odsazení konců; přidaný kus prodlouží jen díl bez pevného konce`, () => {
    const { f, high, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'topCover', from: high[1], to: high[2] });
    expect(box(f, id).dx).toBe(1200);
    f.run('assembly.updateSharedPart', { id, startOffset: 30, endOffset: -100 });
    expect(box(f, id).dx).toBe(1130);
    f.run('assembly.updateSharedPart', { id, to: null, endOffset: 0 });
    expect(box(f, id).dx).toBe(1830);
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 2400, y: 20000 }, ...HIGH });
    f.run('assembly.addMember', { assemblyId: aid, memberIds: [c] });
    expect(box(f, id).dx).toBe(2430);
  });

  it(`${N} 7: smazaný krajní kus rozsahu se zapomene, díl vezme řadu od kraje`, () => {
    const { f, high, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'topCover', to: high[2] });
    f.run('selection.delete', { cabinetIds: [high[2]] });
    expect(part(f, id).shared?.to).toBeUndefined();
    expect(errors(f)).toEqual([]);
  });

  it(`${N} 8: společný díl nemůže být členem sestavy`, () => {
    const { f, aid } = kitchen();
    const id = add(f, { assemblyId: aid, kind: 'topCover' });
    expect(f.editor.execute('assembly.create', { memberIds: [id] }).ok).toBe(false);
  });
});

describe('základ 4: zastaralé výsledky / materiál společného dílu', () => {
  it('sokl a krycí deska mají materiál své role i po další změně sestavy', () => {
    const { f, low, aid } = kitchen();
    const [materialId] = Object.keys(f.model.materials) as [string];
    const ids = [add(f, { assemblyId: aid, kind: 'plinth' }), add(f, { assemblyId: aid, kind: 'topCover' })];
    for (const cabinetId of ids)
      for (const role of new Set(part(f, cabinetId).boards.map((b) => b.role)))
        f.run('cabinet.setRole', { cabinetId, role, materialId });
    const materials = () =>
      ids.flatMap((id) => part(f, id).boards.map((b) => boardMaterialId(part(f, id), b)));
    expect(new Set(materials())).toEqual(new Set([materialId]));
    f.run('cabinet.setCorpus', { cabinetId: low[1], depth: 580 });
    expect(new Set(materials())).toEqual(new Set([materialId]));
  });
});
