// AI scénář – šrafy jako vrstva a volba zobrazení (etapa H1c, pokyn uživatele 13. 12.): „v tomhle pohledu
// zešedni povrchové šrafy a ve stylu vypni šrafy řezu“ → layers.tree → view.setLayerState → display.setItems
// → element.graphics (proč) a display.items.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-hladiny-kategorie H1c / pokyn uživatele 13. 12.';

interface Node {
  id: string;
  key: string | null;
  name: string;
  parentId: string | null;
  mode: string;
  effectiveMode: string;
}
interface Graphics {
  why: Record<string, { level: number; source: string }>;
  items: { key: string; visible: boolean; why: { visible: { source: string } } }[];
}

describe(`AI scénář: ${P} / šrafy řezu a povrchové šrafy`, () => {
  it(`${P}: strom má Šrafy › Šrafy řezu / Povrchové šrafy, stav jedním příkazem, proč ukáže vrstvu`, () => {
    const c = start();
    const [wallId] = room(c);
    const v = { viewId: c.viewId };
    // Studie kreslí řez šedou výplní bez šraf – šrafy řezu má Projekt.
    const styles = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info').styles;
    c.ai.call('view.setStyle', { ...v, styleId: must(styles.find((s) => s.name === 'Projekt')).id });
    const tree = () => c.ai.call<Node[]>('layers.tree', v);
    const node = (key: string) => must(tree().find((n) => n.key === key));
    expect(node('hatches.cut')).toMatchObject({ name: 'Šrafy řezu', parentId: node('hatches').id });
    expect(node('hatches.surface').name).toBe('Povrchové šrafy');

    c.ai.call('view.setLayerState', { ...v, layerId: node('hatches.surface').id, mode: 'halftone' });
    c.ai.call('view.setLayerState', { ...v, layerId: node('hatches.cut').id, mode: 'hidden' });
    expect(node('hatches.surface').effectiveMode).toBe('halftone');
    expect(node('hatches.cut').effectiveMode).toBe('hidden');

    const g = c.ai.call<Graphics>('element.graphics', { elementId: must(wallId), viewId: c.viewId });
    expect(g.why['hatch']?.source).toBe('vrstva Šrafy řezu – skrytá (úprava pohledu)');
    const surface = must(g.items.find((i) => i.key === 'wall.surfacePattern'));
    expect(surface.visible).toBe(true);
  });

  it(`${P}: „ve stylu vypni šrafy řezu“ = display.setItems hatch.cut; display.items je ukáže ve skupině Šrafy`, () => {
    const c = start();
    const [wallId] = room(c);
    const styleId = must(
      c.ai.call<{ views: { id: string; styleId: string }[] }>('project.info').views[0],
    ).styleId;
    c.ai.call('display.setItems', { styleId, items: { 'hatch.surface': { visible: false } } });
    const g = c.ai.call<Graphics>('element.graphics', { elementId: must(wallId), viewId: c.viewId });
    const surface = must(g.items.find((i) => i.key === 'wall.surfacePattern'));
    expect(surface.visible).toBe(false);
    expect(surface.why.visible.source).toContain('Povrchové šrafy');
    const master = must(g.items.find((i) => i.key === 'hatch.surface'));
    expect(master.visible).toBe(false);
  });
});
