// AI scénář: okna a dveře v řezu (katalog okna-dveře 20, 2026-12-07) jen JSON voláními nástrojů: okno
// ve stěně, řez napříč oknem, co řez ukazuje (section.elements → fills), překlad jako data typu
// (windowType.list → lintel, windowType.update) – stejný výsledek jako info box typu okna a kresba řezu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Fill {
  elementId: string;
  mark: string;
  parts: string[];
  bottom: number;
  top: number;
}
interface Cut {
  elementId: string;
  pieces: { materialId: string; bottom: number; top: number }[];
}
interface Content {
  cut: Cut[];
  fills: Fill[];
}

describe('AI scénář: okna a dveře v řezu', () => {
  it('katalog okna-dveře 20: řez oknem – rám, křídlo, sklo, parapety a překlad nad nadpražím', () => {
    const c = start();
    const [west] = room(c);
    const [opening, typeId] = c.ai.call<string[]>('window.place', {
      wallId: west,
      template: 'okno-1k',
      center: { x: 0, y: 2000 },
    });
    const [cut] = c.ai.call<string[]>('section.create', {
      start: { x: -2000, y: 2000 },
      end: { x: 8000, y: 2000 },
    });
    const content = c.ai.call<Content>('section.elements', { sectionId: cut });
    const fill = must(content.fills.find((f) => f.elementId === opening));
    expect(fill.parts).toEqual(expect.arrayContaining(['frame', 'sash', 'glass', 'innerSill', 'outerSill']));

    // Překlad: typ ze šablony ho má (250 mm), AI ho zvýší na 300 a změní materiál.
    const type = must(
      c.ai
        .call<{ id: string; lintel: { on: boolean; height: number } }[]>('windowType.list')
        .find((t) => t.id === typeId),
    );
    expect(type.lintel).toMatchObject({ on: true, height: 250 });
    const concrete = must(
      c.ai.call<{ id: string; name: string }[]>('material.list').find((m) => m.name === 'Beton prostý'),
    ).id;
    c.ai.call('windowType.update', { typeId, lintel: { height: 300, materialId: concrete } });
    const after = c.ai.call<Content>('section.elements', { sectionId: cut });
    const wall = must(after.cut.find((x) => x.elementId === west));
    const lintel = must(wall.pieces.find((p) => p.materialId === concrete));
    expect(lintel.bottom).toBe(fill.top);
    expect(lintel.top - lintel.bottom).toBe(300);
  });
});
