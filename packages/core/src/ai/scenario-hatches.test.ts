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

  it(`${P} / připomínka 13. 12.: „v řezu skryj povrchové šrafy, v půdorysu úpravy povrchů“ → section.setLayerState`, () => {
    const c = start();
    const [wallId] = room(c);
    const node = (key: string) =>
      must(c.ai.call<Node[]>('layers.tree', { viewId: c.viewId }).find((n) => n.key === key));
    expect(node('hatches.finish')).toMatchObject({ name: 'Spárořez', parentId: node('hatches').id });
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: -1000, y: 2000 },
      end: { x: 7000, y: 2000 },
    });
    c.ai.call('section.setLayerState', { sectionId, layerId: node('hatches.surface').id, mode: 'hidden' });
    const inSection = c.ai.call<Graphics>('element.graphics', { elementId: must(wallId), viewId: sectionId });
    const surface = must(inSection.items.find((i) => i.key === 'wall.surfacePattern'));
    expect(surface.why.visible.source).toBe('vrstva Povrchové šrafy – skrytá (úprava pohledu)');
    // Půdorys se nezměnil; úpravy povrchů v něm skryje stejný příkaz jako ostatní vrstvy.
    c.ai.call('view.setLayerState', { viewId: c.viewId, layerId: node('hatches.finish').id, mode: 'hidden' });
    const plan = c.ai.call<Graphics>('element.graphics', { elementId: must(wallId), viewId: c.viewId });
    expect(must(plan.items.find((i) => i.key === 'wall.surfacePattern')).visible).toBe(true);
    expect(must(plan.items.find((i) => i.key === 'hatch.finish')).visible).toBe(false);
  });

  it(`${P} / připomínka 13. 12.: „ve 3D vypni spárořez, úpravy povrchů zešedni a ulož to jako kombinaci“`, () => {
    const c = start();
    room(c);
    const [v3] = c.ai.call<string[]>('view3d.create', { name: 'Interiér' });
    const node = (key: string) =>
      must(c.ai.call<Node[]>('layers.tree', { viewId: c.viewId }).find((n) => n.key === key));
    expect(node('finishes')).toMatchObject({ name: 'Úpravy povrchů', parentId: null });
    expect(node('hatches.finish').name).toBe('Spárořez');
    const row = () =>
      must(c.ai.call<{ id: string; tileJoints: boolean }[]>('view3d.list').find((v) => v.id === v3));
    c.ai.call('view3d.setTileJoints', { viewId: v3, visible: true });
    expect(row().tileJoints).toBe(true);
    c.ai.call('view3d.setLayerState', { viewId: v3, layerId: node('hatches.finish').id, mode: 'hidden' });
    c.ai.call('view3d.setLayerState', { viewId: v3, layerId: node('finishes').id, mode: 'halftone' });
    expect(row().tileJoints).toBe(false);
    c.ai.call('layerCombination.create', { name: 'Interiér šedě', viewId: v3 });
    const list = c.ai.call<{ combinations: { name: string; active: boolean }[]; modified: boolean }>(
      'layerCombination.list',
      { viewId: v3 },
    );
    expect(must(list.combinations.find((x) => x.name === 'Interiér šedě')).active).toBe(true);
    expect(list.modified).toBe(false);
  });

  it(`${P} / připomínka 13. 12.: „v půdorysu ukaž barvu podlahy“ = display.setItems covering.floorFill v pohledu`, () => {
    const c = start();
    type Items = { groups: string[]; items: { key: string; group: string; visible: boolean }[] };
    const items = () => c.ai.call<Items>('display.items', { viewId: c.viewId });
    const row = (key: string) => must(items().items.find((i) => i.key === key));
    expect(items().groups).toContain('Úpravy povrchů');
    // Výchozí styly barvu podlahy nekreslí (výkresy se nemění), barva stěn v řezu je zapnutá.
    expect(row('covering.floorFill')).toMatchObject({ group: 'Úpravy povrchů', visible: false });
    c.ai.call('display.setItems', { viewId: c.viewId, items: { 'covering.floorFill': { visible: true } } });
    expect(row('covering.floorFill').visible).toBe(true);
  });
});
