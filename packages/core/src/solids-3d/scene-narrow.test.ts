// 3D po posunu stěny (STAV-vykon, 3. kolo): prvek, který se stěnou nesouvisí, se nepočítá znovu, i když s ní jede
// deska; prvek, který na změněném závisí, ano. Výsledek je vždy týž jako scéna od začátku.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { SolidScene } from './scene-solids.ts';

const P = 'STAV-vykon / 3D';
const viewOf = (m: Model) => Object.values(m.views3d)[0]!;
/** Totéž bez společných objektů, bez paměti; text, protože převod mění zápornou nulu. */
const whole = (m: Model) => {
  const x = JSON.parse(JSON.stringify(m)) as Model;
  return JSON.stringify(new SolidScene().solids(x, viewOf(x)));
};
const same = (scene: SolidScene, m: Model) => JSON.stringify(scene.solids(m, viewOf(m))) === whole(m);

describe(`${P}: jen dotčené prvky`, () => {
  it(`${P}: posun stěny nechá střechy, schodiště, zábradlí a nábytek jinde být; Zpět a Znovu sedí`, () => {
    const h = houseEditor();
    const scene = new SolidScene();
    const m0 = h.editor.model;
    scene.solids(m0, viewOf(m0));
    const free = [m0.stairs, m0.railings, m0.cabinets, m0.worktops, m0.items].flatMap((t) =>
      Object.keys(t ?? {}),
    );
    const roofs = Object.values(m0.elements).flatMap((e) => (e.category === 'roof' ? [e.id] : []));
    const ids: Id[] = [...free, ...roofs].filter((id) => scene.tokens(id)[0]);
    const before = new Map(ids.map((id) => [id, scene.tokens(id)[0]]));
    const moved = h.run('selection.move', { wallIds: [h.wallId], vector: { x: 60, y: 45 } });
    expect(same(scene, moved)).toBe(true);
    // Deska šla se stěnou – právě tu dřív četly skříně, schodiště, zábradlí i střecha celou.
    const slabs = Object.values(moved.elements).filter(
      (e) => e.category === 'slab' && m0.elements[e.id] !== e,
    );
    expect(slabs.length).toBeGreaterThan(0);
    const own = (m: Model, id: Id) => m.elements[id] ?? m.items?.[id] ?? m.cabinets?.[id] ?? m.worktops?.[id];
    const again = ids.filter(
      (id) => scene.tokens(id)[0] !== before.get(id) && own(m0, id) === own(moved, id),
    );
    expect(ids.length).toBeGreaterThan(10);
    expect(again).toEqual([]);
    h.editor.undo();
    expect(same(scene, h.editor.model)).toBe(true);
    h.editor.redo();
    expect(same(scene, h.editor.model)).toBe(true);
  });

  it.each(['dum', 'dum-podkrovi', 'vikyr', 'strop-strecha', 'presah-strechy', 'stresni-okna'])(
    `${P}: bez kteréhokoli druhu prvku i s posunutou deskou je scéna jako od začátku (%s)`,
    (key) => {
      let m = buildSample(findSample(key)!, sequentialIds());
      const scene = new SolidScene();
      scene.solids(m, viewOf(m));
      // Deska o 40 mm níž: podlaha u schodiště i hloubka pod zábradlím jsou jiné.
      for (const e of Object.values(m.elements)) {
        if (e.category !== 'slab') continue;
        m = { ...m, elements: { ...m.elements, [e.id]: { ...e, topOffset: e.topOffset - 40 } } };
      }
      expect(same(scene, m)).toBe(true);
      const kinds = new Map(Object.values(m.elements).map((e) => [e.category, e.id]));
      for (const [kind, id] of kinds) {
        const { [id]: _, ...elements } = m.elements;
        m = { ...m, elements };
        expect(same(scene, m), kind).toBe(true);
      }
    },
    60_000,
  );
});
