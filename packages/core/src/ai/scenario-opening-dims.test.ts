// AI scénář: kótování oken a dveří podle ČSN 01 3420 (pokyn uživatele 2026-11-30) – jen JSON voláními
// nástrojů, stejný výsledek jako „Okótovat otvory“ v půdorysu a v pohledu.
import { describe, expect, it } from 'vitest';
import { must, room, start, type Info } from './scenario-helpers.ts';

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

interface Target {
  ref: Record<string, unknown>;
  label: string;
  at: number;
}

describe('AI scénář: kóty oken a dveří', () => {
  it('pravidla-interakce / kóty 4, 7: AI najde osu okna a líc jádra, okótuje je v řadě a řadu posune jednou kótou', () => {
    const c = start();
    const [left, , right, bottom] = room(c).map(must) as [string, string, string, string];
    c.ai.call('window.place', { wallId: bottom, template: 'okno-1k', offset: 2000 });
    const targets = c.ai.call<Target[]>('dimension.targets', { elementId: bottom });
    const axis = must(targets.find((t) => t.label.startsWith('osa')));
    expect(axis.at).toBe(2450);
    const ids = c.ai.call<string[]>('dimension.createSet', {
      viewId: c.viewId,
      items: [
        [{ wallId: left, face: 'ref' }, axis.ref],
        [axis.ref, { wallId: right, face: 'ref' }],
      ].map((refs) => ({ kind: 'linear', refs })),
      point: { x: 0, y: -1500 },
    });
    const sum = () => c.ai.call<Dim[]>('dimension.list').reduce((s, d) => s + d.value, 0);
    const was = sum();
    c.ai.call('dimension.place', { dimensionIds: [ids[0]], point: { x: 0, y: -2000 } });
    c.ai.call('opening.move', { openingIds: [axis.ref['openingId']], distance: 300 });
    expect(sum()).toBeCloseTo(was);
    const typeId = c.ai
      .call<Info>('project.info')
      .wallTypes.find((t) => t.name === 'Obvodová zateplená 465')?.id;
    c.ai.call('wall.setType', { wallIds: [bottom], typeId });
    const layers = c.ai.call<Target[]>('dimension.targets', { elementId: bottom });
    const core = layers.filter((t) => t.ref['face'] === 'layer' && t.label.includes('(jádro)'));
    expect(core).toHaveLength(2);
    c.ai.call('dimension.create', { kind: 'linear', viewId: c.viewId, refs: core.map((t) => t.ref) });
    expect(c.ai.call<Dim[]>('dimension.list').at(-1)?.value).toBe(must(core[1]).at - must(core[0]).at);
  });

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
