// Popsat základy a sklopený řez v půdorysu základů (docs/navrh-zaklady.md 3.10, etapa Z4, maketa V1).
import { describe, expect, it } from 'vitest';
import type { DraftItem } from '../drafting/types.ts';
import { liveDraft } from '../furniture/label.ts';
import type { Model } from '../model/types.ts';
import { drawnFoundation, roleOf } from '../testing/drawn-foundation.ts';
import { drawView } from '../view/draw-view.ts';
import { isSelectable } from '../view/selectable.ts';

const N = 'navrh-zaklady Z4';
const labels = (m: Model): string[] =>
  Object.values(m.drafts).flatMap((d: DraftItem) => {
    const s = liveDraft(m, d).shape;
    return s.kind === 'label' ? [s.text] : [];
  });
const dims = (m: Model) => Object.values(m.dimensions);

describe(`${N}/1: Popsat základy`, () => {
  it(`${N}/1: doplní popisy, výškové rámečky a kóty a podruhé nic nezdvojí`, () => {
    const h = drawnFoundation();
    h.pergola();
    const first = h.annotate();
    expect(first.length).toBeGreaterThan(20);
    const all = labels(h.model);
    expect(all).toContain('Z1 základový pas 600 × 500, C16/20\nztracené bednění 300, 2 × 250');
    expect(all.filter((t) => t === '-0,300\n-1,300').length).toBeGreaterThanOrEqual(3);
    expect(all).toContain('zemnicí pásek FeZn 30 × 4');
    const texts = h.draw().flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    for (const v of ['11 730', '10 530', '8 830', '4 030', '3 000', '3 065', '4 665', '2 500'])
      expect(texts, v).toContain(v);
    const before = h.model;
    expect(h.annotate()).toEqual([]);
    expect(h.model.drafts).toEqual(before.drafts);
    expect(h.model.dimensions).toEqual(before.dimensions);
  });

  it(`${N}/1: popisek jde vybrat jen v půdorysu základů, v běžném půdorysu není`, () => {
    const h = drawnFoundation();
    h.annotate(['labels']);
    const [id = ''] = Object.keys(h.model.drafts);
    expect(isSelectable(h.model, h.plan(), id)).toBe(true);
    expect(isSelectable(h.model, h.model.views[h.viewId]!, id)).toBe(false);
  });

  it(`${N}/1: smazaný popis i kótu doplní zpátky, ostatní nechá, a jde vybrat jen část`, () => {
    const h = drawnFoundation();
    h.annotate(['labels']);
    expect(dims(h.model)).toHaveLength(0);
    const count = labels(h.model).length;
    h.run('draft.delete', { draftIds: [Object.keys(h.model.drafts)[0]] });
    expect(h.annotate(['labels'])).toHaveLength(1);
    expect(labels(h.model)).toHaveLength(count);
    h.annotate();
    const d = dims(h.model).length;
    expect(d).toBeGreaterThan(5);
    h.run('dimension.delete', { dimensionIds: [dims(h.model)[0]!.id] });
    expect(h.annotate()).toHaveLength(1);
    expect(dims(h.model)).toHaveLength(d);
  });

  it(`${N}/1: jedno Zpět vrátí všechno; popisky patří jen do půdorysu základů`, () => {
    const h = drawnFoundation();
    const before = h.model;
    h.annotate();
    const inPlan = drawView(h.model, h.viewId).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(inPlan.join()).not.toMatch(/základový pas|FeZn/);
    h.editor.undo();
    expect(h.model.drafts).toEqual(before.drafts);
    expect(h.model.dimensions).toEqual(before.dimensions);
  });

  it(`${N}/1: popis se mění s typem základu a zanikne se základem`, () => {
    const h = drawnFoundation();
    h.annotate();
    const typeId = h.model.footings[h.north]!.typeId;
    h.run('footingType.update', { typeId, concreteClass: 'C20/25 – XC2' });
    expect(labels(h.model).join()).toContain('600 × 500, C20/25');
    h.run('footing.delete', { footingIds: [h.north, h.south, h.east, h.west, h.middle] });
    expect(labels(h.model)).toEqual([]);
  });
});

describe(`${N}/2: stejné patky`, () => {
  it(`${N}/2: dvě stejné patky mají jeden popis s počtem kusů, jiná patka vlastní`, () => {
    const h = drawnFoundation();
    h.pergola();
    h.annotate();
    const pads = () => labels(h.model).filter((t) => t.includes('patka'));
    expect(pads()).toEqual(['P1 patka 500 × 500 × 800, C16/20\n2 ks, sloupky Pergola 140 × 140']);
    const pad = Object.values(h.model.footings).filter(
      (f) => h.model.footingTypes[f.typeId]!.shape === 'pad',
    )[1]!;
    h.run('footing.update', { footingIds: [pad.id], bottom: -1400 });
    h.annotate();
    expect(pads()).toHaveLength(2);
    expect(pads().join()).not.toContain('2 ks');
  });
});

describe(`${N}/3: sklopený řez`, () => {
  it(`${N}/3: má šrafu a obrys částí, půdorys kolem šrafu nemá`, () => {
    const h = drawnFoundation();
    const hatches = () => h.draw().filter((p) => p.kind === 'hatch');
    expect(hatches()).toHaveLength(0);
    const [id] = h.run('footing.addFoldedSection', { footingId: h.south, at: 4000 });
    const list = hatches();
    expect(list.length).toBeGreaterThanOrEqual(2);
    const pts = list.flatMap((p) =>
      p.kind === 'hatch' ? p.polygon.flatMap((r) => ('x' in r ? [r] : r)) : [],
    );
    const box = (k: 'x' | 'y') =>
      Math.round(Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])));
    expect([box('x'), box('y')]).toEqual([1000, 600]);
    h.run('footing.updateFoldedSection', { footingId: h.south, sectionId: id, at: 6000 });
    expect(h.model.footings[h.south]!.foldedSections).toEqual([{ id, at: 6000 }]);
    h.run('footing.removeFoldedSection', { footingId: h.south, sectionId: id });
    expect(hatches()).toHaveLength(0);
  });

  it(`${N}/3: mimo pas a na patku nejde, v běžném půdorysu není`, () => {
    const h = drawnFoundation();
    h.pergola();
    const pad = Object.values(h.model.footings).find((f) => h.model.footingTypes[f.typeId]!.shape === 'pad')!;
    const said = (p: object) => {
      const r = h.editor.execute('footing.addFoldedSection', p);
      return r.ok ? '' : r.error.message;
    };
    expect(said({ footingId: h.south, at: 99000 })).not.toBe('');
    expect(said({ footingId: pad.id })).not.toBe('');
    h.run('footing.addFoldedSection', { footingId: h.south, at: 4000 });
    const plan = drawView(h.model, h.viewId).primitives;
    expect(plan.some((p) => roleOf(p)?.includes('sklopen'))).toBe(false);
  });
});
