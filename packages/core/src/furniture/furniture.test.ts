// Označení, údaje, výpis a popiska nábytku (STAV-interier I1c 1–6).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { furnitureList } from '../queries/furniture.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { allFurnitureFacts, furnitureMarks, linkedLabelText, liveDraft } from './index.ts';

const cab = (f: Fixture, x: number, extra: Record<string, unknown> = {}) =>
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(x, 300),
    ...{ width: 800, height: 2000, depth: 600, doors: 2 },
    ...extra,
  })[0] as Id;
const chair = (f: Fixture, x: number, y = 2000) =>
  f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(x, y) })[0] as Id;
const marks = (f: Fixture) => [...furnitureMarks(f.model).values()].sort();

describe('STAV-interier I1c: označení nábytku', () => {
  it('STAV-interier I1c 1: skříně dostanou A01, A02, předměty N01; po smazání nejmenší volné', () => {
    const f = fixture();
    const a = cab(f, 0);
    cab(f, 1000, { width: 600 });
    chair(f, 500);
    expect(f.model.cabinets[a]?.mark).toBe('A01');
    expect(marks(f)).toEqual(['A01', 'A02', 'N01']);
    f.run('selection.delete', { cabinetIds: [a] });
    cab(f, 2000);
    expect(marks(f)).toEqual(['A01', 'A02', 'N01']);
  });

  it('STAV-interier I1c 2: kopie předmětu dostane nové označení, kopie skříně si nechá označení stejné skříně', () => {
    const f = fixture();
    const a = cab(f, 0);
    const n = chair(f, 500);
    f.run('selection.copy', { cabinetIds: [a], itemIds: [n], vector: { x: 0, y: 3000 } });
    expect(f.model.cabinets[a]?.mark).toBe('A01');
    expect(f.model.items[n]?.mark).toBe('N01');
    expect(marks(f)).toEqual(['A01', 'A01', 'N01', 'N02']);
  });

  it('STAV-interier I1c 3: ruční přepis s kontrolou duplicit a přečíslování podle polohy', () => {
    const f = fixture();
    const a = cab(f, 3000);
    const b = cab(f, 0, { width: 600 });
    f.run('furniture.setMark', { elementId: a, mark: 'A12' });
    expect(f.model.cabinets[a]?.mark).toBe('A12');
    expect(() => f.run('furniture.setMark', { elementId: b, mark: 'a12' })).toThrow(/už má/);
    const n = chair(f, 500);
    expect(() => f.run('cabinet.update', { cabinetId: n, mark: 'x' })).toThrow();
    expect(() => f.run('furniture.setMark', { elementId: n, mark: 'A12' })).toThrow(/už má/);
    f.run('furniture.renumberMarks', { kind: 'cabinet', order: 'position' });
    // Ručně zapsané A12 přečíslování nechá (zadání uživatele 2026-12-22), po vymazání ho zařadí.
    expect(f.model.cabinets[b]?.mark).toBe('A01');
    expect(f.model.cabinets[a]?.mark).toBe('A12');
    f.run('furniture.setMark', { elementId: a, mark: '' });
    f.run('furniture.renumberMarks', {});
    expect(f.model.cabinets[a]?.mark).toBe('A02');
  });
});

describe('STAV-interier I1c: údaje, výpis a popiska nábytku', () => {
  /** Místnost 4 × 3 m s číslem 101, skříň v ní, židle mimo. */
  function scene() {
    const f = fixture();
    room(f);
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: { x: 2000, y: 1500 } });
    f.run('room.update', { roomId, number: '101', name: 'Šatna' });
    const a = cab(f, 500);
    const n = chair(f, 8000);
    return { f, roomId: roomId as Id, a, n };
  }

  it('STAV-interier I1c 4: místnost podle středu půdorysu kusu, rozměry a podlaží', () => {
    const { f, roomId, a, n } = scene();
    const facts = allFurnitureFacts(f.model);
    const fa = facts.find((x) => x.id === a);
    expect(fa).toMatchObject({ mark: 'A01', roomId, room: '101 Šatna', size: '800 × 600 × 2000' });
    expect(facts.find((x) => x.id === n)).toMatchObject({ mark: 'N01', roomId: null, room: '' });
    const list = furnitureList.run(f.model, { roomId }) as { id: Id }[];
    expect(list.map((x) => x.id)).toEqual([a]);
  });

  it('STAV-interier I1c 5: výpis nábytku má sloupce zadání, filtr místnosti a sečte stejné kusy', () => {
    const { f, roomId } = scene();
    chair(f, 9000);
    const [id] = f.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
    const def = f.model.schedules[id as Id];
    expect(def?.fields).toEqual(['mark', 'name', 'size', 'material', 'storey', 'room', 'count']);
    const items = (d: NonNullable<typeof def>) =>
      computeSchedule(f.model, d)
        .rows.filter((r) => r.kind === 'item')
        .map((r) => r.cells);
    expect(items(def!).map((c) => c.mark)).toEqual(['A01', 'N01', 'N02']);
    f.run('schedule.update', { scheduleId: id, filter: { roomIds: [roomId] } });
    expect(items(f.model.schedules[id as Id]!).map((c) => c.mark)).toEqual(['A01']);
    f.run('schedule.update', {
      scheduleId: id,
      fields: ['name', 'size', 'count'],
      groupBy: ['name', 'size'],
      itemize: false,
      filter: { roomIds: [] },
    });
    const sum = items(f.model.schedules[id as Id]!);
    expect(sum.find((c) => c.name !== 'Skříň')?.count).toBe(2);
  });

  it('STAV-interier I1c 6: popiska navázaná na kus ukazuje živě označení a další údaje', () => {
    const { f, a, n } = scene();
    const [d] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: {
        kind: 'label',
        tip: vec(900, 600),
        elbow: vec(1500, 2000),
        text: '',
        link: { elementId: a },
      },
    });
    const shape = () => f.model.drafts[d as Id]?.shape as { text: string; link?: unknown };
    expect(shape().text).toBe('A01');
    f.run('furniture.setMark', { elementId: a, mark: 'A14' });
    const [typeId] = f.run('labelType.create', { name: 'Místnost', rows: ['{Označení}', '{Místnost}'] });
    expect(linkedLabelText(f.model, { elementId: a, typeId: typeId as Id })).toBe('A14\n101 Šatna');
    f.run('labelType.update', { typeId, rows: ['{Označení} – {Název}'] });
    f.run('label.setType', { labelIds: [d], typeId });
    expect(liveDraft(f.model, f.model.drafts[d as Id]!).shape).toMatchObject({ text: 'A14 – Skříň' });
    // Kontrola rozdílu I1c: popiska smazaného kusu jde dál upravit, text zůstane.
    const [tmp] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: {
        kind: 'label',
        tip: vec(0, 0),
        elbow: vec(1, 1),
        text: '',
        link: { elementId: n },
      },
    });
    f.run('selection.delete', { itemIds: [n] });
    f.run('draft.update', { draftIds: [tmp], leader: false });
    expect(f.model.drafts[tmp as Id]?.shape).toMatchObject({ text: 'N01' });
    f.run('draft.update', { draftIds: [d], text: 'skříň vlastní' });
    expect(shape()).toMatchObject({ text: 'skříň vlastní' });
    expect(shape().link).toBeUndefined();
    f.run('draft.update', { draftIds: [d], link: { elementId: a } });
    f.run('draft.update', { draftIds: [d], link: null });
    expect(shape()).toMatchObject({ text: 'A14' });
    expect(shape().link).toBeUndefined();
    expect(() =>
      f.run('draft.create', {
        storeyId: f.storeyId,
        shape: {
          kind: 'label',
          tip: vec(0, 0),
          elbow: vec(1, 1),
          text: '',
          link: { elementId: 'x' },
        },
      }),
    ).toThrow(/neexistuje/);
  });
});
