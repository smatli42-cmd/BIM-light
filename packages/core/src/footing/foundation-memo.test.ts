// Tvar základů se drží podle stavby (fronta ZK-1): kóta ho nezahodí, změna základu, stěny a schodiště ano.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { NOT_BUILT, ROOM_PARTS } from '../memo/model-parts.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { trackModel } from '../solids-3d/scene-track.ts';
import { allWalls } from '../wall/queries.ts';
import { foundation } from './foundation.ts';

const sample = (key: string) => {
  const s = findSample(key);
  if (!s) throw new Error(`Ukázka ${key} chybí`);
  return buildSample(s, sequentialIds());
};

describe('fronta ZK-1: tvar základů podle stavby', () => {
  it.each([
    'zaklady-zkosene',
    'zaklady',
    'zaklady-patky',
    'zaklady-odskoky',
    'zaklady-vykres',
    'zaklady-kontrola',
  ])('fronta ZK-1: výpočet nečte části modelu, jejichž změnu přeskočí (%s)', (key) => {
    const { model, reads } = trackModel(sample(key));
    expect(foundation(model).length).toBeGreaterThan(0);
    const read = new Set([...reads.keys()].map((k) => k.split('/')[0]));
    expect([...NOT_BUILT, ...ROOM_PARTS].filter((p) => read.has(p))).toEqual([]);
  });

  it('fronta ZK-1: po změně výkresu se nepočítá, po posunu stěny ano; Zpět a Znovu sedí', () => {
    const m = sample('zaklady');
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9) });
    const run = (name: string, params: unknown) => {
      expect(editor.execute(name, params)).toMatchObject({ ok: true });
      return editor.model;
    };
    const first = foundation(m);
    let before = workCounts();
    const scaled = run('view.setScale', { viewId: Object.keys(m.views)[0], scale: 20 });
    expect(foundation(scaled)).toBe(first);
    expect(workSince(before).foundation).toBe(0);

    before = workCounts();
    const host = first.find((s) => s.wall)?.wall ?? allWalls(m)[0]!;
    const moved = run('selection.move', { wallIds: [host.id], vector: { x: 250, y: 180 } });
    const after = foundation(moved);
    expect(workSince(before).foundation).toBeGreaterThan(0);
    expect(after).toEqual(foundation(JSON.parse(JSON.stringify(moved)) as Model));
    expect(after).not.toEqual(first);
    editor.undo();
    expect(foundation(editor.model)).toEqual(first);
    editor.redo();
    expect(foundation(editor.model)).toEqual(after);
  });
});
