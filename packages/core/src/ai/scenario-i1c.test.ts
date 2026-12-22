// AI scénář – I1c označení, vlastnosti a výpis nábytku (docs/STAV-interier.md, I1c): jen JSON voláními
// zařídí šatnu (dvě skříně a židle), zjistí označení a místnost dotazem furniture.list, přepíše označení,
// přečísluje, založí výpis nábytku filtrovaný na místnost a vloží popisku navázanou na skříň.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'STAV-interier I1c';

interface Piece {
  id: string;
  kind: string;
  mark: string;
  room: string | null;
  roomId: string | null;
}
interface Table {
  rows: { kind: string; cells: Record<string, unknown> }[];
}

describe(`AI scénář: ${P} / označení a výpis nábytku`, () => {
  it(`${P} 1–6 / označení A01 / N01, přepis, výpis po místnosti, popiska s označením`, () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('room.update', { roomId, number: '104', name: 'Šatna' });
    const box = { width: 900, height: 2200, depth: 600, doors: 2 };
    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: { x, y } });
    const [a] = c.ai.call<string[]>('cabinet.create', { ...at(200, 3000), ...box });
    const [b] = c.ai.call<string[]>('cabinet.create', { ...at(1200, 3000), ...box, width: 800 });
    c.ai.call('item.place', { template: 'chair', ...at(9000, 2000) });

    let list = c.ai.call<Piece[]>('furniture.list', { storeyId: c.storeyId });
    expect(list.map((p) => p.mark).sort()).toEqual(['A01', 'A02', 'N01']);
    expect(must(list.find((p) => p.id === a)).room).toBe('104 Šatna');
    expect(must(list.find((p) => p.kind === 'item')).roomId).toBeNull();

    c.ai.call('furniture.setMark', { elementId: a, mark: 'A12' });
    expect(c.ai.raw('furniture.setMark', { elementId: b, mark: 'A12' }).ok).toBe(false);
    c.ai.call('furniture.renumberMarks', { kind: 'cabinet', start: 11, order: 'position' });
    list = c.ai.call<(Piece & { manualMark?: true })[]>('furniture.list', { roomId });
    // Ručně zapsané A12 zůstane, prázdné označení ho vrátí do číslování.
    expect(list.map((p) => p.mark)).toEqual(['A12', 'A11']);
    expect(list[0]).toMatchObject({ manualMark: true });
    c.ai.call('furniture.setMark', { elementId: a, mark: '' });
    c.ai.call('furniture.renumberMarks', { kind: 'cabinet', start: 11 });
    list = c.ai.call<Piece[]>('furniture.list', { roomId });
    expect(list.map((p) => p.mark)).toEqual(['A11', 'A12']);

    const [sch] = c.ai.call<string[]>('schedule.create', {
      source: 'furniture',
      name: 'Výpis nábytku – šatna',
      filter: { roomIds: [roomId] },
    });
    const t = c.ai.call<Table>('schedule.table', { scheduleId: sch });
    expect(t.rows.filter((r) => r.kind === 'item').map((r) => r.cells['mark'])).toEqual(['A11', 'A12']);

    const [lbl] = c.ai.call<string[]>('draft.create', {
      storeyId: c.storeyId,
      shape: {
        kind: 'label',
        tip: { x: 650, y: 3300 },
        elbow: { x: 1500, y: 1500 },
        text: '',
        link: { elementId: a, fields: ['mark', 'name'] },
      },
    });
    c.ai.call('furniture.setMark', { elementId: a, mark: 'A20' });
    const drafts = c.ai.call<{ id: string; shape: { text: string } }[]>('draft.list', {
      storeyId: c.storeyId,
    });
    expect(must(drafts.find((d) => d.id === lbl)).shape.text).toBe('A20 – Skříň');

    // Připomínka uživatele 2026-12-14: popsat všechen nábytek – kus s popiskou (a) další nedostane.
    const added = c.ai.call<string[]>('furnitureLabel.addAll', { storeyId: c.storeyId, roomId });
    // Zadání uživatele 2026-12-22: popisovaná skříň zároveň dostane první volné číslo podle polohy.
    expect(added).toHaveLength(1);
    expect(c.ai.call<string[]>('furnitureLabel.add', { elementIds: [a, b] })).toEqual([]);

    // Zadání uživatele 2026-12-22: kolečko na středu kusu, odtažené dostane čáru, tu jde vypnout.
    interface Tag {
      id: string;
      tag: { mark: string; rows: string[]; outside: boolean; leader: boolean };
    }
    const tag = () =>
      must(c.ai.call<Tag[]>('draft.list', { storeyId: c.storeyId }).find((d) => d.id === added[0])).tag;
    expect(tag()).toEqual({ mark: 'A01', rows: [], outside: false, leader: false });
    c.ai.call('selection.move', { draftIds: added, vector: { x: 0, y: -1500 } });
    expect(tag()).toMatchObject({ outside: true, leader: true });
    c.ai.call('draft.update', { draftIds: added, leader: false });
    expect(tag()).toMatchObject({ outside: true, leader: false });
  });
});
