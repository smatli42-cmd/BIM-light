// AI scénář „nastavení kót slovně“ (pokyn uživatele 2026-11-30): „ve stylu Projekt chci kóty se šipkami,
// číslo 3,5 mm tučně a v metrech na dvě místa“. AI dotazem zjistí položky a hodnoty, nastaví je jedním
// příkazem a ověří; pak uloží variantu jako nový styl (Uložit jako styl).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Settings {
  styleId: string;
  settings: Record<string, unknown>;
  defaults: Record<string, unknown>;
  labels: Record<string, string>;
  markers: Record<string, string>;
  drawingFont: string;
  commonFonts: string[];
}

describe('AI scénář: nastavení kót ve stylu', () => {
  it('„kóty se šipkami, číslo 3,5 mm tučně, v metrech“ → style.setDimensionSettings, ověří dotazem', () => {
    const c = start();
    const info = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const project = must(info.styles.find((s) => s.name === 'Projekt'));
    // 1) Co jde nastavit (české názvy) a výchozí hodnoty podle ČSN.
    const before = c.ai.call<Settings>('style.dimensionSettings', { styleId: project.id });
    expect(before.settings['marker']).toBe('tick');
    expect(before.labels['textHeight']).toBe('Výška čísla');
    const arrow = must(Object.entries(before.markers).find(([, l]) => /plná šipka/i.test(l)))[0];
    // 2) Nastaví najednou.
    c.ai.call('style.setDimensionSettings', {
      styleId: project.id,
      settings: {
        marker: arrow,
        textHeight: 3.5,
        textBold: true,
        unit: 'm',
        decimals: 2,
        trailingZeros: true,
      },
    });
    const after = c.ai.call<Settings>('style.dimensionSettings', { styleId: project.id });
    expect(after.settings).toMatchObject({ marker: 'arrow', textHeight: 3.5, textBold: true, unit: 'm' });
    // 3) Pohled se stylem Projekt ukáže totéž (dotaz podle pohledu).
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId: project.id });
    const ofView = c.ai.call<Settings>('style.dimensionSettings', { viewId: c.viewId });
    expect(ofView.styleId).toBe(project.id);
    // 4) Uložit jako styl: nový styl s jiným zakončením, původní beze změny.
    const [copy] = c.ai.call<string[]>('style.create', {
      name: 'Projekt – tečky',
      fromStyleId: project.id,
      dimension: { marker: 'dot' },
    });
    const copied = c.ai.call<Settings>('style.dimensionSettings', { styleId: copy });
    expect(copied.settings).toMatchObject({ marker: 'dot', textHeight: 3.5 });
    // 5) Písmo (pokyn uživatele 2026-11-30): výkres Arial Narrow, čísla kót Calibri; běžná písma z dotazu.
    expect(before.commonFonts).toContain('Arial Narrow');
    c.ai.call('style.setDrawingFont', { styleId: project.id, fontFamily: 'Arial Narrow' });
    c.ai.call('style.setDimensionSettings', { styleId: project.id, settings: { fontFamily: 'Calibri' } });
    const fonts = c.ai.call<Settings>('style.dimensionSettings', { styleId: project.id });
    expect(fonts.drawingFont).toBe('Arial Narrow');
    expect(fonts.settings['fontFamily']).toBe('Calibri');
    // 6) Zpět na ČSN.
    c.ai.call('style.setDimensionSettings', { styleId: project.id, settings: {}, reset: true });
    const reset = c.ai.call<Settings>('style.dimensionSettings', { styleId: project.id });
    expect(reset.settings).toEqual(reset.defaults);
  });
});
