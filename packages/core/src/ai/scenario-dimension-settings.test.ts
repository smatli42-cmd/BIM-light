// AI scénář „nastavení kót slovně“ (pokyn uživatele 2026-11-30): „ve stylu Projekt chci kóty se šipkami,
// číslo 3,5 mm tučně a v metrech na dvě místa“. AI dotazem display.items zjistí volby a hodnoty, nastaví je jedním
// příkazem a ověří; pak uloží variantu jako nový styl (Uložit jako styl). Od NZ6 položky kresby.
import { describe, expect, it } from 'vitest';
import { itemRow, must, start } from './scenario-helpers.ts';

describe('AI scénář: nastavení kót ve stylu', () => {
  it('„kóty se šipkami, číslo 3,5 mm tučně, v metrech“ → display.setItems, ověří dotazem', () => {
    const c = start();
    const info = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const project = must(info.styles.find((s) => s.name === 'Projekt'));
    const styleId = project.id;
    const option = (target: object, key: string, name: string) =>
      must(itemRow(c, target as { styleId: string }, key).options[name]);
    const set = (items: object) => c.ai.call('display.setItems', { styleId, items });
    // 1) Co jde nastavit (české názvy) a výchozí hodnoty podle ČSN.
    const shape = option({ styleId }, 'dimension.marker', 'shape') as {
      value: unknown;
      names?: Record<string, string>;
    };
    expect(shape.value).toBe('tick');
    const arrow = must(Object.entries(shape.names ?? {}).find(([, l]) => /plná šipka/i.test(l)))[0];
    // 2) Nastaví najednou.
    set({
      'dimension.marker': { options: { shape: arrow } },
      'dimension.text': {
        options: { size: 3.5, bold: true, unit: 'm', decimals: 2, trailingZeros: true },
      },
    });
    expect(option({ styleId }, 'dimension.text', 'size').value).toBe(3.5);
    // 3) Pohled se stylem Projekt ukáže totéž (dotaz podle pohledu).
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId });
    expect(option({ viewId: c.viewId }, 'dimension.marker', 'shape').value).toBe('arrow');
    // 4) Uložit jako styl: nový styl s jiným zakončením, původní beze změny.
    const [copy = ''] = c.ai.call<string[]>('style.create', {
      name: 'Projekt – tečky',
      fromStyleId: styleId,
      items: { 'dimension.marker': { options: { shape: 'dot' } } },
    });
    expect(option({ styleId: copy }, 'dimension.marker', 'shape').value).toBe('dot');
    expect(option({ styleId: copy }, 'dimension.text', 'size').value).toBe(3.5);
    expect(option({ styleId }, 'dimension.marker', 'shape').value).toBe('arrow');
    // 5) Písmo (pokyn uživatele 2026-11-30): výkres Arial Narrow, čísla kót Calibri; běžná písma z dotazu.
    expect(c.ai.call<{ commonFonts: string[] }>('display.items').commonFonts).toContain('Arial Narrow');
    set({
      'text.drawing': { options: { font: 'Arial Narrow' } },
      'dimension.text': { options: { font: 'Calibri' } },
    });
    expect(option({ styleId }, 'text.drawing', 'font').value).toBe('Arial Narrow');
    expect(option({ styleId }, 'dimension.text', 'font').value).toBe('Calibri');
    // 6) Zpět na ČSN.
    c.ai.call('display.resetItems', { styleId, group: 'Kóty' });
    expect(itemRow(c, { styleId }, 'dimension.text').modified).toBe(false);
    expect(option({ styleId }, 'dimension.text', 'size').value).toBe(2.5);
  });
});
