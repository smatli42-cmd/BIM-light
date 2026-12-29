// Výška a geometrie stěn se drží podle stavby (fronta 11-2): kóta ji nezahodí, změna stavby ano.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { NOT_BUILT, ROOM_PARTS } from '../memo/model-parts.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { trackModel } from '../solids-3d/scene-track.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { wallHeight } from '../wall-height/index.ts';
import { wallGeometry } from './geometry.ts';
import { allWalls } from './queries.ts';

const measured = (m: Model) => allWalls(m).map((w) => [wallHeight(m, w), wallGeometry(m, w)]);
/** Týž obsah bez společných objektů: žádná mezipaměť ho nezná. */
const fresh = (m: Model): Model => JSON.parse(JSON.stringify(m)) as Model;

const sample = (key: string) => {
  const s = findSample(key);
  if (!s) throw new Error(`Ukázka ${key} chybí`);
  return buildSample(s, sequentialIds());
};

describe('fronta 11-2: výška a geometrie stěn podle stavby', () => {
  it.each(['kusy', 'krov', 'atika', 'vikyr', 'plocha-strecha', 'steny-pasy', 'zaklady-patky'])(
    'fronta 11-2: výpočet nečte části modelu, jejichž změnu přeskočí (%s)',
    (key) => {
      const m = key === 'kusy' ? kindsScene().model : sample(key);
      const { model, reads } = trackModel(m);
      measured(model);
      const read = new Set([...reads.keys()].map((k) => k.split('/')[0]));
      expect(read.has('elements')).toBe(true);
      expect([...NOT_BUILT, ...ROOM_PARTS].filter((p) => read.has(p))).toEqual([]);
    },
  );

  it('fronta 11-2: po kótě se nepočítá nic, po posunu stěny ano; Zpět a Znovu sedí', () => {
    const h = houseEditor();
    const start = h.editor.model;
    measured(start);
    let before = workCounts();
    const named = h.run('view.setScale', { viewId: h.viewId, scale: 20 });
    expect(named).not.toBe(start);
    measured(named);
    expect(workSince(before)).toMatchObject({ wallHeight: 0, wallBuild: 0 });

    before = workCounts();
    const moved = h.run('selection.move', { wallIds: [h.wallId], vector: { x: 210, y: 130 } });
    const after = measured(moved);
    expect(workSince(before).wallHeight).toBeGreaterThan(0);
    expect(after).toEqual(measured(fresh(moved)));
    expect(after).not.toEqual(measured(start));
    h.editor.undo();
    expect(measured(h.editor.model)).toEqual(measured(fresh(named)));
    h.editor.redo();
    expect(measured(h.editor.model)).toEqual(after);
  });

  it('základ 24: změna priorit materiálů překreslí roh, spoj T i kříž hned, ne až po posunu stěny', () => {
    const m = sample('dum');
    measured(m);
    const joinPriorities = { ...m.joinPriorities, levels: [...m.joinPriorities.levels].reverse() };
    const next: Model = { ...m, joinPriorities };
    const now = measured(next);
    expect(now).toEqual(measured(fresh(next)));
    expect(now).not.toEqual(measured(m));
  });

  it('fronta 11-2: jiná výška podlaží a typ stěny se projeví hned', () => {
    const h = houseEditor();
    const wall = (m: Model, id: Id) => allWalls(m).find((w) => w.id === id)!;
    const m = h.editor.model;
    measured(m);
    const w = wall(m, h.wallId);
    const type = m.wallTypes[w.typeId]!;
    const bands = type.bands.map((b) => ({
      ...b,
      layers: b.layers.map((l) => ({ ...l, thickness: l.thickness * 2 })),
    }));
    const thick: Model = { ...m, wallTypes: { ...m.wallTypes, [type.id]: { ...type, bands } } };
    expect(measured(thick)).toEqual(measured(fresh(thick)));
    expect(wallGeometry(thick, w).section.thickness).toBe(2 * wallGeometry(m, w).section.thickness);
    const storeys = Object.fromEntries(
      Object.entries(m.storeys).map(([id, s]) => [id, { ...s, elevation: s.elevation + 100 }]),
    );
    expect(wallHeight({ ...m, storeys }, w).bottom).toBe(wallHeight(m, w).bottom + 100);
  });
});
