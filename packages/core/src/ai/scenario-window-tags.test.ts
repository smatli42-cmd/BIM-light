// AI scénář popisek oken a dveří a zateplení přes rám (pokyn uživatele 2026-11-30): označení O01 / D01
// podle pořadí, přepis a přečíslování, posun popisky, přetažení zateplení, vypnutí popisek ve stylu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Win {
  id: string;
  tag: string;
  kind: string;
  insulationOverlap: number;
}

describe('AI scénář: popisky oken a dveří, zateplení přes rám', () => {
  it('okna O01, O02 a dveře D01; přepis, přečíslování, přetažení zateplení, vypnutí popisek', () => {
    const c = start();
    const walls = room(c);
    const place = (wall: number, template: string, x: number, y: number) =>
      must(c.ai.call<string[]>('window.place', { wallId: must(walls[wall]), template, center: { x, y } })[0]);
    const a = place(1, 'okno-1k', 1500, 4000);
    const b = place(1, 'okno-1k', 4500, 4000);
    const d = place(3, 'dvere-1k', 3000, 0);
    const list = () => c.ai.call<Win[]>('window.list');
    const tag = (id: string) => must(list().find((w) => w.id === id)).tag;
    expect([tag(a), tag(b), tag(d)]).toEqual(['O01', 'O02', 'D01']);
    // Přepis a kontrola duplicit (stejné označení se odmítne).
    c.ai.call('opening.setTag', { openingId: b, tag: 'O10' });
    expect(tag(b)).toBe('O10');
    expect(() => c.ai.call('opening.setTag', { openingId: a, tag: 'O10' })).toThrow();
    c.ai.call('opening.renumberTags', { kind: 'window', order: 'position' });
    expect([tag(a), tag(b)].sort()).toEqual(['O01', 'O02']);
    // Popiska jinam a zateplení přes rám jen u jednoho okna.
    c.ai.call('opening.setTagOffset', { openingIds: [a], offset: { x: 0, y: 600 } });
    c.ai.call('opening.setInsulationOverlap', { openingIds: [a], overlap: 20 });
    expect(must(list().find((w) => w.id === a)).insulationOverlap).toBe(20);
    expect(must(list().find((w) => w.id === b)).insulationOverlap).toBe(30);
    // Popisky hromadně vypnout ve stylu Projekt.
    const info = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const project = must(info.styles.find((s) => s.name === 'Projekt'));
    c.ai.call('style.setParts', {
      styleId: project.id,
      parts: { 'window.tag': false, 'window.doorLabel': false },
    });
    const parts = c.ai.call<{ key: string; visible: boolean }[]>('style.parts', { styleId: project.id });
    expect(
      parts.filter((p) => p.key === 'window.tag' || p.key === 'window.doorLabel').map((p) => p.visible),
    ).toEqual([false, false]);
  });
});
