// AI scénář NZ6 (návrh nastavení zobrazení, kóty a popisky): „ve Studii nechci u zásuvek čísla okruhů a výšky chci na
// dvě místa, v tomhle pohledu ještě skryj čísla místností – a řekni mi proč“ – AI ověří tabulkou a důvodem.
import { describe, expect, it } from 'vitest';
import { itemRow, start, viewStyle } from './scenario-helpers.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ6';

describe(`AI scénář: ${N} – kóty, razítka a elektro značky`, () => {
  it(`${N}: styl skryje označení okruhu a změní zápis výšek, pohled místně razítko; null vrátí výchozí`, () => {
    const c = start();
    c.ai.call('view.setDetail', { viewId: c.viewId, detail: 'medium' });
    const { styleId } = viewStyle(c);
    c.ai.call('display.setItems', {
      styleId,
      items: {
        'electro.mark': { visible: false },
        'levelDim.text': { options: { decimals: 2, zero: 'plain' } },
      },
    });
    const view = { viewId: c.viewId };
    c.ai.call('display.setItems', {
      ...view,
      items: { 'room.stamp': { options: { fields: ['name', 'area'] } } },
    });
    expect(itemRow(c, view, 'electro.mark').visible).toBe(false);
    expect(itemRow(c, view, 'levelDim.text').options.decimals?.value).toBe(2);
    expect(itemRow(c, view, 'room.stamp').options.fields?.value).toEqual(['name', 'area']);
    expect(itemRow(c, { styleId }, 'room.stamp').options.fields?.value).toEqual(['number', 'name', 'area']);
    // „Proč“: výška výchozí velikosti je z velikostí na papíře, okruh skryl styl.
    const row = itemRow(c, view, 'electro.mark') as unknown as {
      why: { visible: { level: number }; options: Record<string, { source: string }> };
    };
    expect(row.why.options.size?.source).toContain('velikosti na papíře');
    expect(row.why.visible.level).toBeGreaterThan(1);
    // Jiný styl zůstal; návrat jedním příkazem.
    c.ai.call('display.setItems', { styleId, items: { 'electro.mark': null, 'levelDim.text': null } });
    expect(itemRow(c, view, 'electro.mark').visible).toBe(true);
    expect(itemRow(c, view, 'levelDim.text').options.decimals?.value).toBe(3);
    // Neznámý údaj razítka a položka jen s volbami (písmo výkresu nejde skrýt) se odmítnou.
    const bad = (items: object) => c.ai.raw('display.setItems', { styleId, items }).ok;
    expect(bad({ 'room.stamp': { options: { fields: ['barva'] } } })).toBe(false);
    expect(bad({ 'text.drawing': { visible: false } })).toBe(false);
  });
});
