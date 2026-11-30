import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { fixture, room } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cleanFontName, DEFAULT_DRAWING_FONT } from './drawing-font.ts';
import { displayV11toV12, projectV56toV57 } from './migrate-v11.ts';

type Text = Extract<Primitive, { kind: 'text' }>;
type Styles = Record<string, Record<string, unknown>>;

function setup() {
  const f = fixture();
  const [left, , right] = room(f);
  const styleId = f.style('Projekt');
  f.run('view.setStyle', { viewId: f.viewId, styleId });
  const [d] = f.run('dimension.create', {
    kind: 'linear',
    refs: [
      { wallId: left, face: 'ref' },
      { wallId: right, face: 'ref' },
    ],
    viewId: f.viewId,
    offset: 2500,
  });
  const texts = () => drawView(f.model, f.viewId).primitives.filter((p): p is Text => p.kind === 'text');
  const dimText = () => texts().find((t) => t.source.dimensionId === d);
  return { f, styleId, texts, dimText };
}

describe('STAV-koty-nastaveni / písmo (pokyn uživatele 2026-11-30: písmo, co mám ve Windows)', () => {
  it('STAV-koty-nastaveni 17: výchozí písmo výkresu ISOCPEUR – texty písmo nenesou (vykreslení dá výchozí)', () => {
    const t = setup();
    expect(t.f.model.display.styles[t.styleId]?.drawingFont).toBe(DEFAULT_DRAWING_FONT);
    expect(t.dimText()?.font).toBeUndefined();
  });

  it('STAV-koty-nastaveni 17: písmo výkresu stylu dostanou všechny texty výkresu', () => {
    const t = setup();
    t.f.run('style.setDrawingFont', { styleId: t.styleId, fontFamily: 'Arial Narrow' });
    expect(t.texts().length).toBeGreaterThan(0);
    expect(t.texts().every((x) => x.font === 'Arial Narrow')).toBe(true);
    t.f.run('style.setDrawingFont', { styleId: t.styleId, fontFamily: null });
    expect(t.dimText()?.font).toBeUndefined();
  });

  it('STAV-koty-nastaveni 18: písmo čísla kót přebije písmo výkresu; null = písmo výkresu', () => {
    const t = setup();
    t.f.run('style.setDrawingFont', { styleId: t.styleId, fontFamily: 'Arial Narrow' });
    t.f.run('style.setDimensionSettings', { styleId: t.styleId, settings: { fontFamily: 'Calibri' } });
    expect(t.dimText()?.font).toBe('Calibri');
    t.f.run('style.setDimensionSettings', { styleId: t.styleId, settings: { fontFamily: null } });
    expect(t.dimText()?.font).toBe('Arial Narrow');
  });

  it('STAV-koty-nastaveni, Rozhodl Code 10: jméno písma bez uvozovek a středníků, prázdné = výchozí', () => {
    expect(cleanFontName('  "Segoe UI";  ')).toBe('Segoe UI');
    expect(cleanFontName('   ')).toBeNull();
    const t = setup();
    t.f.run('style.setDrawingFont', { styleId: t.styleId, fontFamily: '  ' });
    expect(t.f.model.display.styles[t.styleId]?.drawingFont).toBe(DEFAULT_DRAWING_FONT);
  });

  it('migrace zobrazení 11 → 12 a projektu 56 → 57: ISOCPEUR a písmo čísla null, vlastní hodnota zůstane', () => {
    const out = displayV11toV12({
      styles: { a: { id: 'a', dimension: { marker: 'tick' } }, b: { id: 'b', drawingFont: 'Arial' } },
    });
    const s = out['styles'] as Styles;
    expect(s['a']).toEqual({
      id: 'a',
      drawingFont: 'ISOCPEUR',
      dimension: { fontFamily: null, marker: 'tick' },
    });
    expect(s['b']?.['drawingFont']).toBe('Arial');
    const p = projectV56toV57({ display: { schemaVersion: 11, styles: {} } });
    expect(p['display']).toEqual({ schemaVersion: 12, styles: {} });
  });
});
