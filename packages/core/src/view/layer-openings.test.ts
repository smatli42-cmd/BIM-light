// Vrstvy Okna a Dveře (STAV-okna-dvere bod 41): každá řídí jen své výplně – v půdorysu, řezu i pohledu,
// v zámku, v počtu prvků, ve skrytí kategorie i přes AI.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from './draw-view.ts';
import { layerIdOf } from './item-layer.ts';
import { isSelectable } from './selectable.ts';

const P = 'STAV-okna-dvere 41';

interface Node {
  id: string;
  name: string;
  count: number | null;
}

/** Stěna s oknem a dveřmi a pohled před ní (řez i fasáda). */
function scene() {
  const c = start();
  const [wall] = c.ai.call<string[]>('wall.create', {
    storeyId: c.storeyId,
    typeId: c.typeId,
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } },
  });
  const put = (template: string, x: number) =>
    must(c.ai.call<string[]>('window.place', { wallId: wall, template, center: { x, y: 0 } })[0]);
  const window = put('okno-1k', 1500);
  const door = put('dvere-1k', 4500);
  const [niche] = c.ai.call<string[]>('opening.create', { wallId: wall, offset: 2700, width: 400 });
  const line = (kind: 'section' | 'elevation', y: number) =>
    must(
      c.ai.call<string[]>('section.create', {
        kind,
        start: { x: -500, y },
        end: { x: 6500, y },
        direction: 'left',
      })[0],
    );
  const cut = line('section', 0);
  const front = line('elevation', -3000);
  const tree = (viewId: string) => c.ai.call<Node[]>('layers.tree', { viewId });
  const layer = (name: string) => must(tree(c.viewId).find((n) => n.name === name));
  const set = (viewId: string, name: string, state: object) => {
    const states = { [layer(name).id]: state };
    if (viewId === c.viewId) c.ai.call('view.setLayerStates', { viewId, states });
    else c.ai.call('section.setLayerStates', { sectionId: viewId, states });
  };
  return { c, window, door, niche: must(niche), cut, front, layer, set };
}

const drawn = (d: { primitives: readonly { source?: { elementId?: string } }[] }) =>
  new Set(d.primitives.map((p) => p.source?.elementId));

describe(`${P}: vrstvy Okna a Dveře`, () => {
  for (const [name, hides] of [
    ['Okna', 'window'],
    ['Dveře', 'door'],
  ] as const) {
    it(`${P}: skrytá vrstva ${name} v půdorysu, řezu i pohledu skryje jen ${hides === 'door' ? 'dveře' : 'okna'}`, () => {
      const s = scene();
      const other = hides === 'door' ? s.window : s.door;
      const all = [
        [s.c.viewId, () => drawn(drawView(s.c.ai.model(), s.c.viewId))],
        [s.cut, () => drawn(drawSection(s.c.ai.model(), s.cut))],
        [s.front, () => drawn(drawSection(s.c.ai.model(), s.front))],
      ] as const;
      for (const [viewId, draw] of all) {
        expect(draw()).toContain(s[hides]);
        s.set(viewId, name, { visible: false });
        expect(draw()).not.toContain(s[hides]);
        expect(draw()).toContain(other);
      }
    });
  }

  it(`${P}: počet, vrstva prvku a zámek podle druhu výplně; nika patří k oknům`, () => {
    const s = scene();
    expect(s.layer('Okna').count).toBe(2);
    expect(s.layer('Dveře').count).toBe(1);
    const m = () => s.c.ai.model();
    expect(layerIdOf(m(), s.door)).toBe(s.layer('Dveře').id);
    expect(layerIdOf(m(), s.niche)).toBe(s.layer('Okna').id);
    s.set(s.c.viewId, 'Dveře', { locked: true });
    const view = () => must(m().views[s.c.viewId]);
    expect(isSelectable(m(), view(), s.door)).toBe(false);
    expect(isSelectable(m(), view(), s.window)).toBe(true);
  });
});
