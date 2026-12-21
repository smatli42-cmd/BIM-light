// AI scénář S1 (docs/navrh-skupina-sestava.md 3.1–3.3, 3.7): kuchyň z příkazů → co vytvoří Seskupit
// (selection.wholeKind) → sestava → převod staré skupiny z nábytku (group.toAssembly). Myš i AI dojdou ke
// stejnému výsledku: Ctrl+G nad nábytkem volá assembly.create, group.create ho odmítne.
import { describe, expect, it } from 'vitest';
import { furnitureGroup, must, room, start } from './scenario-helpers.ts';

interface Kind {
  kind: 'assembly' | 'group';
  memberIds: string[];
  reason: string;
}

describe('AI scénář: Seskupit nábytek = sestava (S1)', () => {
  it('navrh-skupina-sestava 3.1, 3.2, 3.7: wholeKind, odmítnutí group.create (vždy), assembly.create a group.toAssembly', () => {
    const c = start();
    const box = { storeyId: c.storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
    const cab = (x: number) => must(c.ai.call<string[]>('cabinet.create', { ...box, point: { x, y: 0 } })[0]);
    const line = [0, 600, 1200].map(cab);
    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: line, mark: 'PD1' });
    // Vybraná deska přibere skříňky – kusy sestavy jsou jen skříně.
    const k = c.ai.call<Kind>('selection.wholeKind', { ids: [wt] });
    expect(k.kind).toBe('assembly');
    expect([...k.memberIds].sort()).toEqual([...line].sort());
    const wall = must(room(c)[0]);
    expect(c.ai.call<Kind>('selection.wholeKind', { ids: [wall, ...line] }).kind).toBe('group');
    expect(() => c.ai.call('group.create', { memberIds: line, name: 'Linka' })).toThrow(/assembly\.create/);
    const [a] = c.ai.call<string[]>('assembly.create', { memberIds: k.memberIds, name: 'Linka' });
    const list = c.ai.call<{ id: string; name: string; worktopIds: string[] }[]>('assembly.list');
    expect(list.find((x) => x.id === a)?.name).toBe('Linka');
    // S3: deska, jejíž skříňky jsou všechny v sestavě, patří sestavě (editor ji kreslí a upravuje).
    expect(list.find((x) => x.id === a)?.worktopIds).toEqual([wt]);
    // Celá sestava sama sestavu znovu nevytvoří – Seskupit z ní udělá skupinu (S2, Rozhodl Code S2 7).
    expect(c.ai.call<Kind>('selection.wholeKind', { ids: line }).kind).toBe('group');

    const isl = [3000, 3600].map(cab);
    const [g] = furnitureGroup(c, isl, 'Ostrůvek');
    const [b] = c.ai.call<string[]>('group.toAssembly', { groupId: g });
    expect(c.ai.call<unknown[]>('group.list')).toHaveLength(0);
    const isle = c.ai.call<{ id: string; name: string; memberIds: string[] }[]>('assembly.list');
    expect(isle.find((x) => x.id === b)).toMatchObject({ name: 'Ostrůvek' });
  });
});
