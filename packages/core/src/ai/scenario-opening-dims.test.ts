// AI scénář: kótování oken a dveří podle ČSN 01 3420 (pokyn uživatele 2026-11-30) – jen JSON voláními
// nástrojů, stejný výsledek jako „Okótovat otvory“ v půdorysu a v pohledu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Dim {
  id: string;
  value: number;
  openingId?: string;
  below?: string[];
}
interface Level {
  ref: { kind: string; edge?: string };
  text: string;
  at: number;
}

describe('AI scénář: kóty oken a dveří', () => {
  it('ČSN 01 3420 / otvory: okno okótované šířkou nad čarou a výškou (parapetem) pod ní, parapet podle stylu, výškové kóty v pohledu jdou s oknem', () => {
    const c = start();
    const walls = room(c);
    const bottom = must(walls[3]);
    const [win] = c.ai.call<string[]>('window.place', { wallId: bottom, template: 'okno-1k', offset: 2000 });
    const styles = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info').styles;
    const projekt = must(styles.find((s) => s.name === 'Projekt')).id;
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId: projekt });
    const chain = c.ai.call<string[]>('dimension.openings', { wallId: bottom, viewId: c.viewId });
    expect(chain).toHaveLength(3);
    const dims = () => c.ai.call<Dim[]>('dimension.list', { viewId: c.viewId });
    const w = must(dims().find((d) => d.openingId === win));
    expect(w).toMatchObject({ value: 900, below: ['1 200 (900)'] });
    c.ai.call('style.setParts', { styleId: projekt, parts: { 'dimension.openingSill': false } });
    expect(must(dims().find((d) => d.openingId === win)).below).toEqual(['1 200']);

    const [south] = c.ai.call<string[]>('section.create', {
      kind: 'elevation',
      start: { x: -1000, y: -3000 },
      end: { x: 7000, y: -3000 },
      direction: 'left',
      styleId: projekt,
    });
    c.ai.call('levelDim.openings', { sectionId: south });
    const levels = () => c.ai.call<Level[]>('levelDim.list', { sectionId: south });
    expect(levels().map((l) => l.text)).toEqual(['+0,900', '+2,100']);
    const at0 = must(levels()[0]).at;
    c.ai.call('opening.move', { openingIds: [win], distance: 400 });
    expect(Math.abs(must(levels()[0]).at - at0)).toBeCloseTo(400);
  });
});
