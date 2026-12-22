// Náhled typu popisky okna a dveří v okně editoru (docs/maketa-editor-popisek.md, obrázky 8 a 9).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { builtinLabelType, type LabelType } from '../label/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import {
  openingLabelSample,
  openingLabelSubject,
  openingLabelView,
  withoutOpeningLabels,
} from './label-sample.ts';

const P = 'navrh-editor-popisek P3';
const type = (id: string) => builtinLabelType(id) as LabelType;

describe(`${P}: náhled typu na okně a dveřích`, () => {
  it(`${P}: popiska v náhledu je stejná jako na výkrese, model se nemění`, () => {
    const f = fixture();
    const [wallId] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: vec(0, 0), end: vec(5000, 0) },
    }) as [Id];
    const [w] = f.run('window.place', { wallId, template: 'okno-1k', center: vec(2000, 0) }) as [Id];
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
    const before = f.model;
    const view = f.model.views[f.viewId]!;
    const subject = openingLabelSubject(f.model, 'window', w);
    const o = { type: type('label-window-circle'), spot: 'window.tag', subject, scale: view.scale } as const;
    const all = drawView(f.model, f.viewId).primitives;
    expect(openingLabelSample(f.model, view, o).primitives).toEqual(
      all.filter((p) => p.source.role === 'popiska okna'),
    );
    const moved = openingLabelSample(f.model, view, { ...o, offset: vec(1000, 0) });
    const base = openingLabelSample(f.model, view, o);
    expect(moved.layout.center.x - base.layout.center.x).toBeCloseTo(1000);
    expect(withoutOpeningLabels(f.model, all).some((p) => p.source.role === 'popiska okna')).toBe(false);
    expect(withoutOpeningLabels(f.model, all, 'jiny')).toHaveLength(all.length);
    expect(f.model).toBe(before);
  });

  it(`${P}: projekt bez oken a dveří ukáže vzorový kus O01 a D01 ve stěně`, () => {
    const f = fixture();
    const view = f.model.views[f.viewId]!;
    for (const [kind, spot, id, first] of [
      ['window', 'window.tag', 'label-window-circle', 'O01'],
      ['door', 'door.tag', 'label-door-circle', 'D01'],
      ['door', 'door.label', 'label-door-size', '800'],
    ] as const) {
      const subject = openingLabelSubject(f.model, kind, null);
      expect(subject.elementId).toBeNull();
      const s = openingLabelSample(f.model, view, { type: type(id), spot, subject, scale: 50 });
      expect(s.lines[0]?.text).toBe(first);
      const at = openingLabelView(f.model, subject, view);
      expect(drawView(at.model, at.view.id).primitives.length).toBeGreaterThan(5);
    }
  });
});
