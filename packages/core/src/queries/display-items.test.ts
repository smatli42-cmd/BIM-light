// Návrh nastavení zobrazení (2026-12-08) část 6: dotazy display.items a display.compare – co vidí AI a z čeho
// se generuje okno Nastavení zobrazení; element.graphics vrací i položky druhu prvku s důvodem.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

const K = 'návrh nastavení zobrazení 6';

interface ItemRow {
  key: string;
  group: string;
  label: string;
  hasLine: boolean;
  visible: boolean;
  pen?: number | string;
  lineType?: string;
  color?: string | null;
  modified: boolean;
  why: { visible: { level: number; source: string }; pen?: { level: number; source: string } };
}
interface MeaningRow {
  key: string;
  pen: number | string;
  lineType: string;
  modified: boolean;
}
interface Table {
  target: { styleId: string; name: string; detail: string };
  groups: string[];
  meanings: MeaningRow[];
  items: ItemRow[];
}
interface Compare {
  styles: { id: string; name: string }[];
  meanings: { key: string; values: Record<string, { pen: unknown }> }[];
  items: { key: string; label: string; values: Record<string, { visible: boolean; pen?: unknown }> }[];
}

function ctx() {
  const c = start();
  const { styles } = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
  const id = (name: string) => must(styles.find((s) => s.name === name)).id;
  const table = (p: object) => c.ai.call<Table>('display.items', p);
  const item = (p: object, key: string) => must(table(p).items.find((i) => i.key === key));
  return { ...c, id, table, item };
}

describe('návrh nastavení zobrazení 6: dotazy na položky kresby', () => {
  it(`${K}: bez parametrů katalog – skupiny, významy čar a položky s továrními hodnotami po podrobnostech`, () => {
    const c = ctx();
    const cat = c.ai.call<{
      groups: string[];
      meanings: { key: string; factory: object }[];
      items: { key: string; hasLine: boolean; defaults: Record<string, object>; description: string }[];
      projectMeanings: MeaningRow[];
    }>('display.items');
    expect(cat.groups).toEqual(expect.arrayContaining(['Stěny', 'Okna a dveře']));
    expect(cat.meanings.map((m) => m.key)).toEqual(expect.arrayContaining(['above', 'hidden', 'axis']));
    const axis = must(cat.items.find((i) => i.key === 'beam.axis'));
    expect(axis.hasLine).toBe(true);
    expect(Object.keys(axis.defaults)).toEqual(['coarse', 'medium', 'fine']);
    expect(axis.description.length).toBeGreaterThan(10);
    expect(must(cat.projectMeanings.find((m) => m.key === 'above'))).toMatchObject({
      pen: 5,
      modified: false,
    });
  });

  it(`${K}: styl – účinné hodnoty, „upraveno“ jen u odchylky, důvod s patrem a zdrojem`, () => {
    const c = ctx();
    const styleId = c.id('Studie');
    expect(c.item({ styleId }, 'wall.above')).toMatchObject({
      hasLine: true,
      visible: true,
      pen: 5,
      lineType: 'dash-double-dot-fine',
      color: null,
      modified: false,
    });
    c.ai.call('display.setItems', { styleId, items: { 'wall.above': { pen: 2 } } });
    const row = c.item({ styleId }, 'wall.above');
    expect(row).toMatchObject({ pen: 2, lineType: 'dash-double-dot-fine', modified: true });
    expect(row.why.pen).toMatchObject({ level: 2, source: 'styl Studie · položka Stěna nad rovinou řezu' });
    expect(c.item({ styleId: c.id('Projekt') }, 'wall.above')).toMatchObject({ pen: 5, modified: false });
  });

  it(`${K}: položka bez čáry má jen viditelnost (žádné nastavení, které nic nedělá)`, () => {
    const c = ctx();
    const row = c.item({ styleId: c.id('Studie') }, 'window.sills');
    expect(row.hasLine).toBe(false);
    expect(row).not.toHaveProperty('pen');
    expect(row).not.toHaveProperty('lineType');
  });

  it(`${K}: pohled – styl + místní úprava; „upraveno“ = uloženo v pohledu`, () => {
    const c = ctx();
    const before = c.table({ viewId: c.viewId });
    c.ai.call('display.setItems', { styleId: before.target.styleId, items: { 'slab.above': { pen: 3 } } });
    expect(c.item({ viewId: c.viewId }, 'slab.above')).toMatchObject({ pen: 3, modified: false });
    c.ai.call('display.setItems', { viewId: c.viewId, items: { 'slab.above': { visible: false } } });
    const row = c.item({ viewId: c.viewId }, 'slab.above');
    expect(row).toMatchObject({ visible: false, pen: 3, modified: true });
    expect(row.why.visible).toMatchObject({ level: 4 });
  });

  it(`${K}: významy čar ve stylu – přepis stylu je „upraveno“, projekt ne`, () => {
    const c = ctx();
    const styleId = c.id('Studie');
    c.ai.call('display.setLineMeanings', { meanings: { hidden: { lineType: 'dotted' } } });
    c.ai.call('display.setLineMeanings', { styleId, meanings: { above: { pen: 2 } } });
    const t = c.table({ styleId });
    expect(must(t.meanings.find((m) => m.key === 'above'))).toMatchObject({ pen: 2, modified: true });
    expect(must(t.meanings.find((m) => m.key === 'hidden'))).toMatchObject({
      lineType: 'dotted',
      modified: false,
    });
    expect(c.item({ styleId }, 'wall.above').pen).toBe(2);
  });

  it(`${K}: display.compare vrátí jen to, v čem se styly liší`, () => {
    const c = ctx();
    const a = c.id('Studie');
    const b = c.id('Projekt');
    const base = c.ai.call<Compare>('display.compare', { styleIds: [a, b] });
    expect(base.items.map((i) => i.key)).not.toContain('wall.above');
    c.ai.call('display.setItems', { styleId: a, items: { 'wall.above': { pen: 2 } } });
    c.ai.call('display.setLineMeanings', { styleId: b, meanings: { axis: { pen: 1 } } });
    const diff = c.ai.call<Compare>('display.compare', { styleIds: [a, b] });
    const wall = must(diff.items.find((i) => i.key === 'wall.above'));
    expect(wall.values[a]?.pen).toBe(2);
    expect(wall.values[b]?.pen).toBe(5);
    expect(diff.styles.map((s) => s.name)).toEqual(['Studie', 'Projekt']);
    expect(diff.meanings.map((m) => m.key)).toEqual(['axis']);
    expect(() => c.ai.call('display.compare', { styleIds: [a, 'neexistuje'] })).toThrow();
  });

  it(`${K}: element.graphics vrátí položky druhu prvku s důvodem („proč je ta čára taková“)`, () => {
    const c = ctx();
    const [wallId] = c.ai.call<string[]>('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      points: [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
      ],
    });
    const g = c.ai.call<{
      items: {
        key: string;
        visible: boolean;
        pen: number;
        why: { pen: { level: number; source: string } };
      }[];
    }>('element.graphics', { elementId: wallId, viewId: c.viewId });
    const above = must(g.items.find((i) => i.key === 'wall.above'));
    expect(above).toMatchObject({ visible: true, pen: 5 });
    expect(above.why.pen.source).toBe('význam čáry Nad rovinou řezu');
    // Položky druhu a dvě položky skupiny Šrafy, které platí pro každý modelový prvek (H1c).
    expect(g.items.every((i) => i.key.startsWith('wall.') || i.key.startsWith('hatch.'))).toBe(true);
  });
});
