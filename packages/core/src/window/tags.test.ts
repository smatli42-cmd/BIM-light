import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { openingLabel } from './opening-label.ts';
import { allTags } from './tags.ts';

function house() {
  const f = fixture();
  const ids = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(8000, 5000),
  }) as string[];
  const midY = (id: string) => {
    const w = f.wall(id);
    return Math.abs(w.path.start.x - w.path.end.x) > 1 ? (w.path.start.y + w.path.end.y) / 2 : NaN;
  };
  const bottom = ids.find((id) => midY(id) === 0)!;
  const top = ids.find((id) => midY(id) === 5000)!;
  const place = (wallId: string, template: string, offset: number) =>
    f.run('window.place', { wallId, template, offset })[0] as string;
  const w1 = place(bottom, 'okno-1k', 1000);
  const w2 = place(bottom, 'okno-2k', 4000);
  const d1 = place(top, 'dvere-1k', 3000);
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
  return { f, w1, w2, d1 };
}

const texts = (f: ReturnType<typeof fixture>, role: string) =>
  drawView(f.model, f.viewId).primitives.flatMap((p) =>
    p.kind === 'text' && p.source.role === role ? [p.text] : [],
  );

describe('pokyn uživatele 2026-11-30: popisky oken (O01) a dveří (šířka / výška)', () => {
  it('označení podle pořadí přidání: okna O01, O02, dveře D01; uloží se u instance', () => {
    const { f, w1, w2, d1 } = house();
    const t = allTags(f.model);
    expect([t.get(w1), t.get(w2), t.get(d1)]).toEqual(['O01', 'O02', 'D01']);
    expect(f.model.openings[w2]!.fill!.tag).toBe('O02');
    // Smazané okno nemění označení ostatních; nové dostane nejmenší volné číslo.
    f.run('opening.delete', { openingIds: [w1] });
    expect(allTags(f.model).get(w2)).toBe('O02');
    const wall = f.model.openings[w2]!.hostId;
    const w3 = f.run('window.place', { wallId: wall, template: 'okno-1k', offset: 6500 })[0] as string;
    expect(allTags(f.model).get(w3)).toBe('O01');
  });

  it('přepis označení s kontrolou duplicit a hromadné přečíslování', () => {
    const { f, w1, w2 } = house();
    f.run('opening.setTag', { openingId: w1, tag: 'O07' });
    expect(allTags(f.model).get(w1)).toBe('O07');
    expect(() => f.run('opening.setTag', { openingId: w2, tag: 'o07' })).toThrow(/už má/);
    f.run('opening.renumberTags', { kind: 'window', start: 1 });
    expect([allTags(f.model).get(w1), allTags(f.model).get(w2)]).toEqual(['O01', 'O02']);
  });

  it('půdorys: kroužek s označením u oken, u dveří čára se šířkou dveří a výškou otvoru 1970', () => {
    const { f } = house();
    expect(texts(f, 'popiska okna').sort()).toEqual(['O01', 'O02']);
    expect(texts(f, 'popiska dveří')).toEqual(['800', '1 970']);
  });

  it('zapnutí / vypnutí hromadně stylem (Studie bez popisek), označení dveří volitelně', () => {
    const { f } = house();
    f.run('view.setParts', { viewId: f.viewId, parts: { 'window.tag': false, 'door.label': false } });
    expect(texts(f, 'popiska okna')).toEqual([]);
    expect(texts(f, 'popiska dveří')).toEqual([]);
    f.run('view.setParts', { viewId: f.viewId, parts: { 'door.tag': true } });
    expect(texts(f, 'popiska okna')).toEqual(['D01']);
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Studie') });
    expect(texts(f, 'popiska okna')).toEqual([]);
  });

  it('popiska jde posunout (posun od výchozí polohy, jde s oknem); null = výchozí', () => {
    const { f, w1 } = house();
    const geo = () => {
      const l = openingLabel(f.model, f.model.openings[w1]!, 'window.tag', 50)!;
      return { center: l.at, anchor: l.piece.center };
    };
    const c0 = geo().center;
    f.run('opening.setTagOffset', { openingIds: [w1], offset: { x: 500, y: -200 } });
    expect(geo().center).toEqual({ x: c0.x + 500, y: c0.y - 200 });
    // Okno se posune → popiska jde s ním (stejný posun jako konec odkazové čáry v okně).
    const a0 = geo().anchor;
    f.run('opening.move', { openingIds: [w1], distance: 500 });
    const a1 = geo().anchor;
    expect(geo().center.x).toBeCloseTo(c0.x + 500 + (a1.x - a0.x), 6);
    f.run('opening.setTagOffset', { openingIds: [w1], offset: null });
    expect(geo().center.x).toBeCloseTo(c0.x + (a1.x - a0.x), 6);
  });
});
