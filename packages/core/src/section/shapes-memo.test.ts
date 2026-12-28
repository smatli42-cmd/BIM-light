// Výběr a přichytávání v řezu se drží podle prvků (fronta 32-1, 32-2): kóta je nezahodí, změna prvku ano.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { sequentialIds } from '../ids/index.ts';
import { DRAWN_PARTS } from '../memo/model-parts.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { trackModel } from '../solids-3d/scene-track.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { drawSection } from './draw.ts';
import { sectionShapes } from './pick.ts';
import { sectionSnapEdges } from './snap.ts';
import type { Section } from './types.ts';

const sec = (m: Model, id: string) => m.sections[id] as Section;
const read = (m: Model, id: string) => [sectionShapes(m, sec(m, id)), sectionSnapEdges(m, sec(m, id))];
/** Týž obsah bez společných objektů: žádná mezipaměť ho nezná. */
const fresh = (m: Model): Model => JSON.parse(JSON.stringify(m)) as Model;

const sample = (key: string) => {
  const s = findSample(key);
  if (!s) throw new Error(`Ukázka ${key} chybí`);
  return buildSample(s, sequentialIds());
};

describe('fronta 32-1, 32-2: plochy a hrany řezu', () => {
  it.each(['kusy', 'dum', 'dum-podkrovi', 'vikyr', 'zaklady-dum', 'skryti-pohled'])(
    'fronta 32-2: výpočet nečte části modelu, jejichž změnu přeskočí (%s)',
    (key) => {
      const m = key === 'kusy' ? kindsScene().model : sample(key);
      for (const s of Object.values(m.sections)) {
        const { model, reads } = trackModel(m);
        sectionShapes(model, s);
        sectionSnapEdges(model, s);
        const parts = new Set([...reads.keys()].map((k) => k.split('/')[0]));
        expect(parts.has('elements')).toBe(true);
        expect(DRAWN_PARTS.filter((p) => parts.has(p))).toEqual([]);
      }
    },
    60_000,
  );

  it('fronta 32-2: po změně půdorysu a jiného řezu se nepočítá nic, po posunu stěny ano; Zpět a Znovu sedí', () => {
    const h = houseEditor();
    const first = read(h.editor.model, h.sectionId);
    let before = workCounts();
    h.run('view.setScale', { viewId: h.viewId, scale: 20 });
    const other = Object.values(h.editor.model.sections).find((s) => s.id !== h.sectionId)!;
    const noted = h.run('selection.move', { sectionIds: [other.id], vector: { x: 70, y: 70 } });
    expect(read(noted, h.sectionId)).toEqual(first);
    expect(workSince(before).sectionShapes).toBe(0);

    before = workCounts();
    const moved = h.run('selection.move', { wallIds: [h.wallId], vector: { x: 210, y: 130 } });
    const after = read(moved, h.sectionId);
    expect(workSince(before).sectionShapes).toBe(2);
    expect(after).not.toEqual(first);
    expect(after).toEqual(read(fresh(moved), h.sectionId));
    h.editor.undo();
    expect(read(h.editor.model, h.sectionId)).toEqual(first);
    h.editor.redo();
    expect(read(h.editor.model, h.sectionId)).toEqual(after);
  });

  it('fronta 32-2: posunutý řez má nové plochy hned', () => {
    const h = houseEditor();
    const first = read(h.editor.model, h.sectionId);
    const moved = h.run('selection.move', { sectionIds: [h.sectionId], vector: { x: 900, y: 900 } });
    expect(read(moved, h.sectionId)).toEqual(read(fresh(moved), h.sectionId));
    expect(read(moved, h.sectionId)).not.toEqual(first);
  });

  it('fronta 32-1: kresba, výběr i přichytávání řezu hledají viditelné prvky jednou', () => {
    const h = houseEditor();
    const m = h.run('selection.move', { wallIds: [h.wallId], vector: { x: 15, y: 25 } });
    const before = workCounts();
    drawSection(m, h.sectionId);
    read(m, h.sectionId);
    expect(workSince(before).sectionElements).toBe(1);
  });
});
