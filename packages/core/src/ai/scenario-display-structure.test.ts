// AI scénář NZ4 (návrh nastavení zobrazení, vrstvené konstrukce): „ve Studii ukaž vrstvy a šrafu stěn, v řezu jen
// nosné jádro a nech to jen v tom řezu“ – dva příkazy; AI ověří tabulkou, „proč“ a náhledem.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ4';

interface Row {
  key: string;
  visible: boolean;
  modified: boolean;
  options?: Record<string, { value: unknown }>;
  why: { visible: { level: number; source: string } };
}

describe(`AI scénář: ${N} – vrstvy, šrafy a jen jádro`, () => {
  it(`${N}: styl Studie dostane vrstvy a šrafu stěn, řez místně jen jádro, půdorys zůstane celý`, () => {
    const c = start();
    const walls = room(c);
    const info = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const style = (name: string) => must(info.styles.find((s) => s.name === name)).id;
    const styleId = style('Studie');
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: 3000, y: -1000 },
      end: { x: 3000, y: 5000 },
      styleId: style('Projekt'),
    });
    const table = (p: object) => c.ai.call<{ items: Row[] }>('display.items', p).items;
    const row = (p: object, key: string) => must(table(p).find((r) => r.key === key));
    // 1) Studie: tovární hrubá podrobnost vrstvy ani šrafu nemá.
    expect(row({ styleId }, 'wall.layers').visible).toBe(false);
    const svg = () => c.ai.call<{ svg: string }>('display.preview', { group: 'Stěny', styleId }).svg;
    const before = svg();
    // 2) Styl: hranice vrstev a šrafa stěn jedním příkazem.
    c.ai.call('display.setItems', {
      styleId,
      items: { 'wall.layers': { visible: true }, 'wall.hatch': { visible: true } },
    });
    expect(row({ styleId }, 'wall.hatch')).toMatchObject({ visible: true, modified: true });
    expect(svg()).not.toBe(before);
    // 3) Řez: konstrukční zobrazení místně – styl Projekt ani půdorys se nemění.
    c.ai.call('display.setItems', {
      viewId: sectionId,
      items: {
        'wall.composition': { options: { scope: 'core' } },
        'slab.composition': { options: { scope: 'core' } },
        'roof.composition': { options: { scope: 'core' } },
      },
    });
    expect(row({ viewId: sectionId }, 'wall.composition').options?.scope?.value).toBe('core');
    expect(row({ styleId: style('Projekt') }, 'wall.composition').options?.scope?.value).toBe('all');
    // 4) „Proč“ u konkrétní stěny v půdorysu ve stylu Studie.
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId });
    const g = c.ai.call<{ items: Row[] }>('element.graphics', { elementId: walls[0], viewId: c.viewId });
    expect(must(g.items.find((i) => i.key === 'wall.layers')).why.visible.source).toContain('Studie');
    // 5) Průchozí materiál vypnout = zapnout dělicí čáru; null vrátí výchozí.
    c.ai.call('display.setItems', { styleId, items: { 'wall.seam': { visible: true } } });
    expect(row({ styleId }, 'wall.seam').visible).toBe(true);
    c.ai.call('display.setItems', {
      styleId,
      items: { 'wall.seam': null, 'wall.layers': null, 'wall.hatch': null },
    });
    expect(svg()).toBe(before);
  });
});
