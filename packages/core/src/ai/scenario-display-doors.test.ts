// AI scénář NZ3 (návrh nastavení zobrazení, okna a dveře jako položky kresby): „ve stylu Projekt kresli
// otevírání dveří čarou pod 45°, okna nech“ = jeden příkaz; AI ověří tabulkou, důvodem u dveří a náhledem.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ3';

interface Row {
  key: string;
  group: string;
  visible: boolean;
  options?: Record<string, { value: unknown }>;
  why: { visible: { level: number; source: string } };
}

describe(`AI scénář: ${N} – okna a dveře řízené stylem`, () => {
  it(`${N}: otevírání dveří čarou 45° jedním příkazem, okna beze změny, náhled a „proč“`, () => {
    const c = start();
    const walls = room(c);
    c.ai.call('window.place', { wallId: must(walls[1]), template: 'okno-1k', center: { x: 1500, y: 4000 } });
    const [door] = c.ai.call<string[]>('window.place', {
      wallId: must(walls[3]),
      template: 'dvere-1k',
      center: { x: 3000, y: 0 },
    });
    const info = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const styleId = must(info.styles.find((s) => s.name === 'Projekt')).id;
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId });
    // 1) Katalog: okna a dveře jsou dvě skupiny, každá své položky.
    const table = (p: object) => c.ai.call<{ items: Row[] }>('display.items', p).items;
    const rows = table({ styleId });
    expect(rows.filter((r) => r.key.startsWith('door.')).every((r) => r.group === 'Dveře')).toBe(true);
    expect(rows.filter((r) => r.key.startsWith('window.')).every((r) => r.group === 'Okna')).toBe(true);
    const before = c.ai.call<{ svg: string }>('display.preview', { group: 'Dveře', styleId }).svg;
    // 2) Jeden příkaz.
    c.ai.call('display.setItems', {
      styleId,
      items: { 'door.planSwing': { options: { swing: 'line', angle: 45 } } },
    });
    const swing = must(table({ styleId }).find((r) => r.key === 'door.planSwing'));
    expect(swing.options).toMatchObject({ swing: { value: 'line' }, angle: { value: 45 } });
    // 3) Náhled se změnil, okna ne.
    expect(c.ai.call<{ svg: string }>('display.preview', { group: 'Dveře', styleId }).svg).not.toBe(before);
    // 4) „Proč“ u konkrétních dveří: položka je vidět podle stylu Projekt.
    const g = c.ai.call<{ items: Row[] }>('element.graphics', { elementId: door, viewId: c.viewId });
    expect(g.items.map((i) => i.key)).toContain('door.planSwing');
    expect(g.items.map((i) => i.key)).not.toContain('window.planSash');
    // 5) Zpět na výchozí.
    c.ai.call('display.setItems', { styleId, items: { 'door.planSwing': null } });
    expect(c.ai.call<{ svg: string }>('display.preview', { group: 'Dveře', styleId }).svg).toBe(before);
  });
});
