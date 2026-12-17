// Volba Skryté hrany (katalog-pohledy-styly-zobrazeni, Otevřené: režim „skryté hrany“; pokyn uživatele
// 2026-12-17): kreslit čárkovaně / nekreslit ve stylu, v pohledu i ve všech stylech; platí pro pohled, řez
// i pohled editoru skříně; jen data stylu (položky kresby), prvky modelu beze změny.
import { describe, expect, it } from 'vitest';
import { drawCabinetEditorView } from '../../cabinet/editor-view.ts';
import { vec } from '../../geometry/index.ts';
import { drawSection } from '../../section/draw.ts';
import { fixture } from '../../testing/fixture.ts';
import { drawItem } from './catalog.ts';
import { HIDDEN_EDGE_KEYS, allStylesHiddenEdges, styleHiddenEdges, viewHiddenEdges } from './hidden-edges.ts';

const K = 'katalog-pohledy-styly-zobrazeni / skryté hrany';

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 820,
    height: 1500,
    depth: 280,
    plinth: 80,
    shelves: 2,
    doors: 2,
  });
  const [sid] = f.run('section.create', {
    start: vec(-500, -1000),
    end: vec(1500, -1000),
    direction: 'left',
    kind: 'elevation',
  });
  const cabinetId = id as string;
  const sectionId = sid as string;
  const hidden = () =>
    drawSection(f.model, sectionId).primitives.filter(
      (p) => p.source.elementId === cabinetId && p.source.role.startsWith('skrytý dílec'),
    );
  return { f, cabinetId, sectionId, hidden };
}

describe(K, () => {
  it(`${K} 1: volba ovládá jen položky „zakrytá hrana“ řezu a pohledu`, () => {
    for (const key of HIDDEN_EDGE_KEYS) {
      const def = drawItem(key);
      expect(def?.line).toBe('hidden');
      expect(def?.views).toContain('section');
    }
  });

  it(`${K} 2: výchozí stav – police za dvířky čárkovaně ve všech stylech`, () => {
    const { f, hidden } = scene();
    expect(allStylesHiddenEdges(f.model.display)).toBe('dashed');
    expect(hidden().length).toBeGreaterThanOrEqual(2);
    for (const h of hidden()) if (h.kind === 'line') expect(h.stroke.lineType).not.toBe('solid');
  });

  it(`${K} 3: nekreslit ve stylu pohledu – police za dvířky zmizí, viditelné hrany zůstanou`, () => {
    const { f, cabinetId, sectionId, hidden } = scene();
    const styleId = f.model.sections[sectionId]!.styleId;
    const visibleBefore = drawSection(f.model, sectionId).primitives.filter(
      (p) => p.source.elementId === cabinetId && !p.source.role.startsWith('skrytý dílec'),
    ).length;
    f.run('display.setHiddenEdges', { styleId, mode: 'off' });
    expect(hidden()).toHaveLength(0);
    const visibleAfter = drawSection(f.model, sectionId).primitives.filter(
      (p) => p.source.elementId === cabinetId,
    ).length;
    expect(visibleAfter).toBe(visibleBefore);
    expect(styleHiddenEdges(f.model.display, f.model.display.styles[styleId]!)).toBe('off');
  });

  it(`${K} 4: místní úprava pohledu přebije styl (patro 4 nad patrem 2)`, () => {
    const { f, sectionId, hidden } = scene();
    f.run('display.setHiddenEdges', { allStyles: true, mode: 'off' });
    f.run('display.setHiddenEdges', { viewId: sectionId, mode: 'dashed' });
    expect(viewHiddenEdges(f.model.display, f.model.sections[sectionId]!)).toBe('dashed');
    expect(hidden().length).toBeGreaterThanOrEqual(2);
  });

  it(`${K} 4b (kontrola rozdílu): přepínač pro všechny styly smaže i místní úpravy pohledů – okno = kresba`, () => {
    const { f, sectionId, hidden } = scene();
    f.run('display.setHiddenEdges', { viewId: sectionId, mode: 'dashed' });
    f.run('display.setHiddenEdges', { allStyles: true, mode: 'off' });
    expect(viewHiddenEdges(f.model.display, f.model.sections[sectionId]!)).toBe('off');
    expect(hidden()).toHaveLength(0);
  });

  it(`${K} 5: všechny styly najednou platí i pro pohled editoru skříně (jeden krok Zpět)`, () => {
    const { f, cabinetId } = scene();
    const editorHidden = () =>
      drawCabinetEditorView(f.model, cabinetId, 'front').primitives.filter((p) =>
        p.source.role.startsWith('skrytý dílec'),
      );
    expect(editorHidden().length).toBeGreaterThanOrEqual(2);
    f.run('display.setHiddenEdges', { allStyles: true, mode: 'off' });
    expect(allStylesHiddenEdges(f.model.display)).toBe('off');
    expect(editorHidden()).toHaveLength(0);
    f.editor.undo();
    expect(allStylesHiddenEdges(f.model.display)).toBe('dashed');
  });

  it(`${K} 6: návrat čárkovaně zachová typ čáry stylu Nábytek; null = výchozí`, () => {
    const { f } = scene();
    const nab = f.style('Nábytek');
    f.run('display.setHiddenEdges', { styleId: nab, mode: 'off' });
    f.run('display.setHiddenEdges', { styleId: nab, mode: 'dashed' });
    expect(f.model.display.styles[nab]!.items?.['cabinet.viewHidden']?.lineType).toBe('dashed-fine');
    f.run('display.setHiddenEdges', { styleId: nab, mode: null });
    expect(f.model.display.styles[nab]!.items?.['section.hiddenEdge']).toBeUndefined();
    expect(styleHiddenEdges(f.model.display, f.model.display.styles[nab]!)).toBe('dashed');
  });

  it(`${K} 7: jednotlivě upravená položka = stav „různě“; prvky modelu se nemění`, () => {
    const { f, cabinetId } = scene();
    const before = f.model.cabinets?.[cabinetId];
    const styleId = f.style('Nábytek');
    f.run('display.setItems', { styleId, items: { 'section.hiddenEdge': { visible: false } } });
    expect(styleHiddenEdges(f.model.display, f.model.display.styles[styleId]!)).toBe('mixed');
    expect(allStylesHiddenEdges(f.model.display)).toBe('mixed');
    expect(f.model.cabinets?.[cabinetId]).toBe(before);
  });

  it(`${K} 8: allStyles se nekombinuje s cílem`, () => {
    const { f, sectionId } = scene();
    const r = f.editor.execute('display.setHiddenEdges', { allStyles: true, viewId: sectionId, mode: 'off' });
    expect(r.ok).toBe(false);
  });
});
