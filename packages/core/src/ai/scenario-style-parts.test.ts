// AI scénář „sada zobrazení slovně“ (pokyn uživatele 2026-11-30): uživatel popíše, co má být vidět
// („styl pro stavební povolení: okna s otevíráním, bez kování“), AI dotazem najde zapínatelné položky,
// založí styl z předvolby a nastaví je najednou; výsledek je běžný styl, který jde dál ručně upravit.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Part {
  key: string;
  group: string;
  label: string;
  description: string;
  visible: boolean;
}

describe('AI scénář: styl z popisu (co má být vidět)', () => {
  it('„styl pro stavební povolení: okna s otevíráním, bez kování“ → nový styl, položky nastavené', () => {
    const c = start();
    const info = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const project = must(info.styles.find((s) => s.name === 'Projekt'));
    // 1) Co lze zapnout / vypnout (katalog s českým popisem).
    const catalog = c.ai.call<Part[]>('style.parts', {});
    const windows = catalog.filter((p) => p.group === 'Okna a dveře');
    const opening = windows.filter((p) => /otevírání|otvírání/i.test(p.label)).map((p) => p.key);
    const hardware = windows.filter((p) => /kování/i.test(p.label)).map((p) => p.key);
    expect(opening.length).toBeGreaterThan(0);
    expect(hardware.length).toBeGreaterThan(0);
    // 2) Nový styl z předvolby Projekt a položky najednou.
    const parts = {
      ...Object.fromEntries(opening.map((k) => [k, true])),
      ...Object.fromEntries(hardware.map((k) => [k, false])),
    };
    const [styleId] = c.ai.call<string[]>('style.create', {
      name: 'Stavební povolení',
      fromStyleId: project.id,
      parts,
    });
    // 3) Pohled ho použije; dotazem ověří, co je vidět.
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId });
    const state = c.ai.call<Part[]>('style.parts', { viewId: c.viewId });
    for (const k of opening) expect(must(state.find((p) => p.key === k)).visible).toBe(true);
    for (const k of hardware) expect(must(state.find((p) => p.key === k)).visible).toBe(false);
    // 4) Ruční úprava dál funguje: v pohledu zapne kování v půdorysu = „upraveno“.
    c.ai.call('view.setParts', { viewId: c.viewId, parts: { 'window.planHardware': true } });
    expect(c.ai.call<{ modified: boolean }>('view.info', { viewId: c.viewId }).modified).toBe(true);
    // Styl sám zůstal beze změny.
    const stored = c.ai.call<(Part & { stored: boolean })[]>('style.parts', { styleId });
    expect(must(stored.find((p) => p.key === 'window.planHardware')).visible).toBe(false);
  });
});
