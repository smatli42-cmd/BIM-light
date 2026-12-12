// Návrh nastavení zobrazení 4 (etapa NZ2): náhled okna Nastavení zobrazení – vzorek skupiny nakreslený jádrem
// s nastavením zobrazení projektu; změna položky ve stylu se v náhledu projeví, ostatní styly ne.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { DRAW_ITEM_GROUPS, DRAW_ITEMS } from '../style/items/catalog.ts';
import { displayPreview, previewKinds, previewSvg } from './preview.ts';

function project() {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId, 'Náhled'), { registry: createCoreRegistry(), newId });
  const style = (name: string) => Object.values(ed.model.display.styles).find((s) => s.name === name)!;
  return { ed, style };
}

const lines = (p: ReturnType<typeof displayPreview>) =>
  (p?.drawing.primitives ?? []).filter((x) => x.kind === 'line');

describe('návrh nastavení zobrazení 4: náhled v okně Nastavení zobrazení', () => {
  it('návrh 4: každá skupina položek má náhled ve všech zobrazeních, kde má položky; vzorek něco nakreslí', () => {
    const { ed, style } = project();
    for (const group of ['Významy čar', ...DRAW_ITEM_GROUPS]) {
      const kinds = previewKinds(group);
      expect(kinds.length, group).toBeGreaterThan(0);
      const views = new Set(DRAW_ITEMS.filter((d) => d.group === group).flatMap((d) => d.views));
      if (views.has('plan')) expect(kinds, group).toContain('plan');
      if (views.has('section')) expect(kinds, group).toContain('section');
      for (const kind of kinds) {
        const p = displayPreview(ed.model.display, group, kind, { styleId: style('Projekt').id });
        expect(lines(p).length, `${group} ${kind}`).toBeGreaterThan(0);
      }
    }
  });

  it('návrh 4: úprava položky ve stylu změní náhled toho stylu, ne ostatních; náhled jako SVG', () => {
    const { ed, style } = project();
    const studie = style('Studie').id;
    const projekt = style('Projekt').id;
    const dd = (id: string) => lines(displayPreview(ed.model.display, 'Stěny', 'plan', { styleId: id }));
    const above = (ls: ReturnType<typeof dd>) =>
      ls.filter((l) => l.stroke.lineType === 'dash-double-dot-fine');
    const before = above(dd(studie)).length;
    expect(before).toBeGreaterThan(0);
    const projektBefore = dd(projekt);
    const r = ed.execute('display.setItems', {
      styleId: studie,
      items: { 'wall.above': { visible: false } },
    });
    expect(r.ok).toBe(true);
    expect(above(dd(studie)).length).toBeLessThan(before);
    expect(dd(projekt)).toEqual(projektBefore);
    const p = displayPreview(ed.model.display, 'Stěny', 'plan', { styleId: studie })!;
    const svg = previewSvg(ed.model.display, p, 300);
    expect(svg.svg.startsWith('<svg')).toBe(true);
    expect(svg.width).toBe(300);
    // Kontrola NZ2: SVG se pamatuje (okno se překresluje při každém kliknutí), nová úprava dá nový náhled.
    expect(previewSvg(ed.model.display, p, 300)).toBe(svg);
  });

  it('návrh 4: místní úprava pohledu a tovární podrobnost jdou do náhledu taky', () => {
    const { ed, style } = project();
    const projekt = style('Projekt').id;
    const n = (group: string, t: Parameters<typeof displayPreview>[3]) =>
      lines(displayPreview(ed.model.display, group, 'plan', t)).length;
    const local = { items: { 'wall.above': { visible: false } } };
    expect(n('Stěny', { styleId: projekt, local })).toBeLessThan(n('Stěny', { styleId: projekt }));
    // Osa trámu je v katalogu od jemné podrobnosti (vzorek Stěny má trámy).
    expect(n('Stěny', { detail: 'fine' })).toBeGreaterThan(n('Stěny', { detail: 'coarse' }));
  });
});
