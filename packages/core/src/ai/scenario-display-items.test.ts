// AI scénář jednotného nastavení zobrazení (návrh nastavení zobrazení 2026-12-08, etapa NZ1; základy 6, 11, 15):
// AI si přečte katalog položek kresby, změní význam čáry a položku ve stylu i v pohledu, ověří výsledek
// a důvod u konkrétního prvku a vrátí vše na výchozí – stejnými příkazy, jaké posílá okno Nastavení zobrazení.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface ItemRow {
  key: string;
  label: string;
  hasLine: boolean;
  visible: boolean;
  pen?: number | string;
  lineType?: string;
  modified: boolean;
}
interface Table {
  target: { styleId: string };
  meanings: { key: string; pen: number | string; lineType: string; modified: boolean }[];
  items: ItemRow[];
}
interface ElementItems {
  items: {
    key: string;
    visible: boolean;
    pen: number;
    lineType: string;
    why: { pen: { level: number; source: string }; visible: { level: number; source: string } };
  }[];
}

function scene() {
  const c = start();
  const rc = must(
    c.ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'),
  );
  // Strop 2 900 mm nad podlahou = celý nad rovinou řezu půdorysu.
  const [slabId] = c.ai.call<string[]>('slab.create', {
    storeyId: c.storeyId,
    typeId: rc.id,
    rect: { a: { x: 0, y: 0 }, b: { x: 6000, y: 4000 } },
    topOffset: 2900,
  });
  const table = (p: object) => c.ai.call<Table>('display.items', p);
  const styleId = table({ viewId: c.viewId }).target.styleId;
  // Stěnový pilíř s dolní hranou 1 500 mm = celý nad rovinou řezu.
  const [wallId] = c.ai.call<string[]>('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.typeId,
    points: [
      { x: 1000, y: 1000 },
      { x: 3000, y: 1000 },
    ],
  });
  c.ai.call('wall.setHeight', {
    wallIds: [wallId],
    height: { baseOffset: 1500, top: { kind: 'height', value: 1000 } },
  });
  const itemOf = (elementId: string | undefined) => (key: string) =>
    must(
      c.ai
        .call<ElementItems>('element.graphics', { elementId, viewId: c.viewId })
        .items.find((i) => i.key === key),
    );
  return { ...c, wallId, styleId, table, slabItem: itemOf(slabId), wallItem: itemOf(wallId) };
}

describe('AI scénář: nastavení zobrazení – položky kresby a významy čar (NZ1)', () => {
  it('návrh nastavení zobrazení 6: „v tomhle stylu čáry nad řezem tenčeji“ = jeden příkaz, ověření dotazem', () => {
    const c = scene();
    expect(c.slabItem('slab.above')).toMatchObject({
      visible: true,
      pen: 5,
      lineType: 'dash-double-dot-fine',
    });
    c.ai.call('display.setLineMeanings', { styleId: c.styleId, meanings: { above: { pen: 2 } } });
    const row = c.slabItem('slab.above');
    expect(row.pen).toBe(2);
    expect(row.why.pen.level).toBe(2);
    expect(row.why.pen.source).toContain('význam čáry Nad rovinou řezu');
    // Změna významu platí pro všechny položky s tímto významem (stěny, desky, střechy, trámy…).
    // Schodiště a zábradlí mají vlastní význam (pokyn uživatele 2026-12-09).
    const above = c
      .table({ styleId: c.styleId })
      .items.filter((i) => i.key.endsWith('.above') && !/^(stair|railing)\./.test(i.key));
    expect(above.length).toBeGreaterThan(5);
    expect(above.every((i) => i.pen === 2 && !i.modified)).toBe(true);
  });

  it('pokyn uživatele 2026-12-09: „schodiště a zábradlí ve stylu tlustší“ = jeden příkaz, zpět null', () => {
    const c = scene();
    const stairRows = () =>
      c.table({ styleId: c.styleId }).items.filter(
        // Řez a pohled mají významy čar řezu (NZ5), tady jde o půdorys.
        (i) => i.hasLine && /^(stair|railing)\.(?!(cut|layers|core|view)$)/.test(i.key),
      );
    expect(stairRows().map((i) => i.pen)).toEqual(stairRows().map(() => 1));
    const thick = { stairs: { pen: 3 }, stairsAbove: { pen: 3 }, stairsHidden: { pen: 3 } };
    c.ai.call('display.setLineMeanings', { styleId: c.styleId, meanings: thick });
    expect(stairRows().every((i) => i.pen === 3)).toBe(true);
    const back = { stairs: null, stairsAbove: null, stairsHidden: null };
    c.ai.call('display.setLineMeanings', { styleId: c.styleId, meanings: back });
    expect(stairRows().every((i) => i.pen === 1)).toBe(true);
  });

  it('návrh nastavení zobrazení 2.3: položka ve stylu, místně v pohledu a u jednoho prvku; null vrací zpět', () => {
    const c = scene();
    c.ai.call('display.setItems', { styleId: c.styleId, items: { 'wall.above': { lineType: 'dashed' } } });
    expect(c.wallItem('wall.above')).toMatchObject({ pen: 5, lineType: 'dashed' });
    expect(c.slabItem('slab.above').lineType).toBe('dash-double-dot-fine');
    c.ai.call('display.setItems', { viewId: c.viewId, items: { 'wall.above': { visible: false } } });
    expect(c.wallItem('wall.above').visible).toBe(false);
    expect(c.wallItem('wall.above').why.visible.level).toBe(4);
    // Přepis jednoho prvku (patro 5) přebije pohled: tahle stěna se nad řezem kreslí, tence.
    c.ai.call('element.setGraphicOverride', {
      elementIds: [c.wallId],
      effect: { items: { 'wall.above': { visible: true, pen: 1 } } },
    });
    expect(c.wallItem('wall.above')).toMatchObject({ visible: true, pen: 1, lineType: 'dashed' });
    c.ai.call('element.setGraphicOverride', { elementIds: [c.wallId], effect: null });
    c.ai.call('display.setItems', { viewId: c.viewId, items: { 'wall.above': null } });
    c.ai.call('display.resetItems', { styleId: c.styleId, keys: ['wall.above'] });
    expect(c.wallItem('wall.above')).toMatchObject({
      visible: true,
      pen: 5,
      lineType: 'dash-double-dot-fine',
    });
    expect(must(c.table({ styleId: c.styleId }).items.find((i) => i.key === 'wall.above')).modified).toBe(
      false,
    );
  });

  it('návrh nastavení zobrazení 6: chyba řekne, co je špatně (neznámá položka, pero u položky bez čáry)', () => {
    const c = scene();
    const unknown = c.ai.raw('display.setItems', { styleId: c.styleId, items: { 'deska.nad': { pen: 2 } } });
    expect(unknown.ok).toBe(false);
    expect(unknown.error?.message).toContain('deska.nad');
    const noLine = c.ai.raw('display.setItems', {
      styleId: c.styleId,
      items: { 'window.sills': { pen: 2 } },
    });
    expect(noLine.ok).toBe(false);
    // Staré příkazy podprvků fungují dál nad stejným úložištěm (do etapy NZ7).
    c.ai.call('style.setParts', { styleId: c.styleId, parts: { 'window.sills': true } });
    const sills = must(c.table({ styleId: c.styleId }).items.find((i) => i.key === 'window.sills'));
    expect(sills).toMatchObject({ visible: true, hasLine: false });
  });
});
