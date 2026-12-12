// Návrh nastavení zobrazení (2026-12-08) 2.1–2.3, etapa NZ1b: generátory berou čáry „nad řezem“, zakryté
// hrany, osy a stopu řezu z položek kresby – změna položky nebo významu čáry opravdu změní výkres.
import { describe, expect, it } from 'vitest';
import { Editor } from '../../commands/editor.ts';
import { createCoreRegistry } from '../../commands/all.ts';
import type { Primitive } from '../../drawing/primitives.ts';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { drawView } from '../../view/draw-view.ts';

const K = 'návrh nastavení zobrazení';

function scene() {
  const newId = sequentialIds();
  const model = buildSample(findSample('cara-nad-rezem')!, newId);
  const ed = new Editor(model, { registry: createCoreRegistry(), newId });
  const viewId = Object.keys(model.views)[0] as string;
  const run = (name: string, params: unknown) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  };
  const lines = (re: RegExp) =>
    drawView(ed.model, viewId).primitives.filter(
      (p): p is Extract<Primitive, { kind: 'line' }> => p.kind === 'line' && re.test(p.source.role),
    );
  const styleId = () => ed.model.views[viewId]!.styleId;
  return { ed, viewId, run, lines, styleId };
}

describe('návrh nastavení zobrazení 2: položky kresby mění výkres', () => {
  it(`${K} 2.1: význam čáry „nad rovinou řezu“ ve stylu změní pero u všech prvků nad řezem`, () => {
    const s = scene();
    const above = /nad řezem|^otvor mimo řez/;
    const pens = () =>
      new Set(
        s
          .lines(above)
          .filter((l) => l.stroke.lineType !== 'dashed')
          .map((l) => l.stroke.pen),
      );
    expect([...pens()]).toEqual([5]);
    s.run('display.setLineMeanings', { styleId: s.styleId(), meanings: { above: { pen: 2 } } });
    expect([...pens()]).toEqual([2]);
    expect(new Set(s.lines(/^stěna nad řezem/).map((l) => l.stroke.lineType))).toEqual(
      new Set(['dash-double-dot-fine']),
    );
  });

  it(`${K} 2.2: položka jednoho druhu prvku – jen desky nad řezem jinak, stěny beze změny`, () => {
    const s = scene();
    s.run('display.setItems', {
      styleId: s.styleId(),
      items: { 'slab.above': { pen: 1, lineType: 'dotted', color: '#ff0000' } },
    });
    for (const l of s.lines(/^deska nad řezem/))
      expect(l.stroke).toEqual({ pen: 1, color: '#ff0000', lineType: 'dotted' });
    for (const l of s.lines(/^stěna nad řezem/)) expect(l.stroke).toMatchObject({ pen: 5 });
  });

  it(`${K} 2.2: vypnutá položka se nekreslí (deska nad řezem, referenční čára), zbytek prvku ano`, () => {
    const s = scene();
    expect(s.lines(/^deska nad řezem/).length).toBeGreaterThan(0);
    expect(s.lines(/^referenční čára/).length).toBeGreaterThan(0);
    const walls = s.lines(/^stěna/).length;
    s.run('display.setItems', {
      viewId: s.viewId,
      items: { 'slab.above': { visible: false }, 'wall.refLine': { visible: false } },
    });
    expect(s.lines(/^deska nad řezem/)).toHaveLength(0);
    expect(s.lines(/^referenční čára/)).toHaveLength(0);
    expect(s.lines(/^stěna/).length).toBe(walls);
  });

  it(`${K} 2.1: osa (referenční čára stěny) bere typ čáry z významu „osa“; položka ho může přebít`, () => {
    const s = scene();
    s.run('display.setLineMeanings', { meanings: { axis: { lineType: 'dash-dot-short' } } });
    expect(new Set(s.lines(/^referenční čára/).map((l) => l.stroke.lineType))).toEqual(
      new Set(['dash-dot-short']),
    );
    s.run('display.setItems', { styleId: s.styleId(), items: { 'wall.refLine': { lineType: 'dotted' } } });
    expect(new Set(s.lines(/^referenční čára/).map((l) => l.stroke.lineType))).toEqual(new Set(['dotted']));
  });

  it(`${K} 2.1: zakrytá hrana (otvor pod rovinou řezu) bere čáru z významu „zakrytá hrana“`, () => {
    const s = scene();
    s.run('view.setCutPlane', { viewId: s.viewId, height: 2500 });
    const below = () =>
      s.lines(/^otvor mimo řez/).filter((l) => l.stroke.lineType !== 'dash-double-dot-fine');
    expect(below().some((l) => l.stroke.lineType === 'dashed')).toBe(true);
    s.run('display.setItems', {
      styleId: s.styleId(),
      items: { 'opening.below': { lineType: 'dotted', pen: 1 } },
    });
    expect(below().every((l) => l.stroke.lineType === 'dotted' && l.stroke.pen === 1)).toBe(true);
  });
});
