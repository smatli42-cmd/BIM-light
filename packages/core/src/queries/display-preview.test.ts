// Návrh nastavení zobrazení 4 a 6 (etapa NZ2): co nového vidí AI – tovární hodnoty podrobnosti
// (display.items detail = sloupce „Podrobnosti“ v okně) a náhled skupiny jako SVG (display.preview).
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

interface Row {
  key: string;
  visible: boolean;
  modified: boolean;
  why: { visible: { level: number; source: string } };
}

function ctx() {
  const c = start();
  const { styles } = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
  const style = (name: string) => must(styles.find((s) => s.name === name)).id;
  return { c, style };
}

describe('návrh nastavení zobrazení 6: dotazy pro okno NZ2', () => {
  it('návrh 4 / 6: display.items s detail vrátí tovární hodnoty podrobnosti (patro 1, beze stylu)', () => {
    const { c, style } = ctx();
    c.ai.call('display.setItems', { styleId: style('Projekt'), items: { 'beam.axis': { visible: true } } });
    const rows = (detail: string) =>
      c.ai.call<{ target: { detail: string }; items: Row[] }>('display.items', { detail });
    const axis = (detail: string) => must(rows(detail).items.find((r) => r.key === 'beam.axis'));
    expect(rows('coarse').target).toEqual({ detail: 'coarse' });
    expect(axis('medium')).toMatchObject({ visible: false, modified: false });
    expect(axis('fine')).toMatchObject({ visible: true, modified: false });
    expect(axis('fine').why.visible).toMatchObject({ level: 1 });
    expect(axis('fine').why.visible.source).toContain('jemná');
  });

  it('návrh 4 / 6: display.preview vrátí SVG vzorku skupiny ve stylu, v pohledu i v podrobnosti', () => {
    const { c, style } = ctx();
    type Svg = { svg: string; width: number; kind: string; kinds: string[]; sample: string };
    const p = c.ai.call<Svg>('display.preview', { group: 'Okna a dveře', styleId: style('Studie') });
    expect(p).toMatchObject({ kind: 'plan', kinds: ['plan', 'section'], width: 600 });
    expect(p.svg.startsWith('<svg')).toBe(true);
    const s = c.ai.call<Svg>('display.preview', { group: 'Okna a dveře', viewId: c.viewId, kind: 'section' });
    expect(s.kind).toBe('section');
    const d = c.ai.call<Svg>('display.preview', { group: 'Stěny', detail: 'fine', width: 200 });
    expect(d.width).toBe(200);
    expect(() => c.ai.call('display.preview', { group: 'Stěny' })).toThrow(/styleId/);
    expect(() => c.ai.call('display.preview', { group: 'Stěny', styleId: 'x', kind: 'section' })).toThrow();
  });
});
