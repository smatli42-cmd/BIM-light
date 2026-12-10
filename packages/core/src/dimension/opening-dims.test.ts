import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { cross, dist, sub, vec, type Vec2 } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { dimensionDefaults } from '../style/dimension-settings.ts';
import { layoutDimension } from './layout.ts';
import { measureDimension } from './measure.ts';
import type { Dimension } from './types.ts';

function setup(style: 'Studie' | 'Projekt' = 'Projekt') {
  const f = fixture();
  const walls = room(f, 6000, 4000);
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style(style) });
  return { f, walls };
}

const texts = (f: ReturnType<typeof fixture>, role?: string) =>
  drawView(f.model, f.viewId)
    .primitives.filter((p): p is Extract<Primitive, { kind: 'text' }> => p.kind === 'text')
    .filter((p) => p.source && 'dimensionId' in p.source && (!role || p.source.role === role));

const dim = (f: ReturnType<typeof fixture>, id: string | undefined) =>
  f.model.dimensions[id as string] as Dimension;

describe('ČSN 01 3420 / otvory: kóta šířky otvoru', () => {
  it('ČSN 01 3420 / otvory, vzor uživatele 2026-11-30: nad čarou „2 200“, pod čarou „1 980 (850)“', () => {
    const { f, walls } = setup();
    const [o, t] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    f.run('windowType.update', { typeId: t, width: 2200, height: 1980 });
    f.run('opening.update', { openingIds: [o], sill: 850 });
    f.run('dimension.openings', { openingIds: [o], viewId: f.viewId });
    expect(texts(f, 'číslo kóty').map((x) => x.text)).toContain('2 200');
    expect(texts(f, 'výška otvoru').map((x) => x.text)).toEqual(['1 980 (850)']);
  });

  it('ČSN 01 3420 / otvory: nad kótovací čarou šířka, pod ní výška otvoru a v Projektu parapet v závorce', () => {
    const { f, walls } = setup();
    const [o] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    const [d] = f.run('dimension.openings', { openingIds: [o], viewId: f.viewId });
    expect(Math.round(measureDimension(f.model, dim(f, d)))).toBe(900);
    expect(texts(f, 'číslo kóty').map((t) => t.text)).toContain('900');
    expect(texts(f, 'výška otvoru').map((t) => t.text)).toEqual(['1 200 (900)']);
    // Výška leží na opačné straně kótovací čáry než šířka .
    const lay = layoutDimension(f.model, dim(f, d), 50, dimensionDefaults(f.model.display.paperSizes))!;
    const [a, b] = lay.line as [Vec2, Vec2];
    const side = (p: Vec2) => Math.sign(cross(sub(b, a), sub(p, a)));
    expect(side(lay.textAt)).toBe(-side(lay.belowAt!));
  });

  it('ČSN 01 3420 / otvory: Studie ukazuje jen výšku bez závorky (parapet je položka stylu)', () => {
    const { f, walls } = setup('Studie');
    const [o] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    f.run('dimension.openings', { openingIds: [o], viewId: f.viewId });
    expect(texts(f, 'výška otvoru').map((t) => t.text)).toEqual(['1 200']);
    f.run('style.setParts', {
      styleId: f.style('Studie'),
      parts: { 'dimension.openingSill': true, 'dimension.openingHeight': false },
    });
    expect(texts(f, 'výška otvoru').map((t) => t.text)).toEqual(['(900)']);
  });

  it('ČSN 01 3420 / otvory: kóta celé stěny i ruční kóta k hranám otvoru dostanou výšku pod čarou', () => {
    const { f, walls } = setup();
    const [o] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    f.run('dimension.wholeWall', { wallId: walls[1], viewId: f.viewId });
    expect(texts(f, 'výška otvoru').map((t) => t.text)).toContain('1 200 (900)');
    const before = texts(f, 'výška otvoru').length;
    f.run('dimension.create', {
      kind: 'linear',
      viewId: f.viewId,
      refs: [
        { wallId: walls[1], face: 'start', openingId: o },
        { wallId: walls[1], face: 'end', openingId: o },
      ],
    });
    expect(texts(f, 'výška otvoru').length).toBeGreaterThan(before);
  });

  it('ČSN 01 3420 / otvory: řetěz stěny – líc, otvory, pilíře, líc; součet = délka líce', () => {
    const { f, walls } = setup();
    f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 3500 });
    const ids = f.run('dimension.openings', { wallId: walls[1], viewId: f.viewId });
    expect(ids).toHaveLength(5);
    const sum = ids.reduce((s, id) => s + measureDimension(f.model, dim(f, id)), 0);
    expect(Math.round(sum)).toBe(6600);
    expect(new Set(ids.map((id) => dim(f, id).alignGroupId)).size).toBe(1);
  });

  it('ČSN 01 3420 / otvory: kótuje se nejužší místo – bezrámové okno světlost mezi stěnou přes rám', () => {
    const { f, walls } = setup();
    const [o, t] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    f.run('windowType.update', { typeId: t, frameless: true });
    const [d] = f.run('dimension.openings', { openingIds: [o], viewId: f.viewId });
    const w = f.model.openings[o as string]!.width;
    const fw = f.model.windowTypes[t as string]!.frame.width;
    expect(Math.round(measureDimension(f.model, dim(f, d)))).toBe(w - 2 * fw);
    expect(texts(f, 'výška otvoru').map((x) => x.text)[0]).toBe(
      `${f.model.openings[o as string]!.height - fw} (900)`.replace(/^(\d)(\d{3})/, '$1 $2'),
    );
  });

  it('ČSN 01 3420 / otvory: zalomené ostění otvor rozšiřuje (obrázek uživatele 2026-12-10) – nejužší je stavební otvor', () => {
    const { f, walls } = setup();
    const [o, t] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    f.run('windowType.update', {
      typeId: t,
      reveals: { exterior: { kind: 'rebate', width: 60, depth: 80 } },
    });
    const [d] = f.run('dimension.openings', { openingIds: [o], viewId: f.viewId });
    expect(Math.round(measureDimension(f.model, dim(f, d)))).toBe(f.model.openings[o as string]!.width);
  });

  it('ČSN 01 3420 / otvory: dveře – v kótě jen šířka stavebního otvoru (výška a průchod jsou v popisce dveří)', () => {
    const { f, walls } = setup();
    const [o] = f.run('window.place', { wallId: walls[0], template: 'dvere-1k', offset: 500 });
    f.run('dimension.openings', { openingIds: [o], viewId: f.viewId });
    const op = f.model.openings[o as string]!;
    expect(texts(f, 'číslo kóty').map((x) => x.text)).toContain(String(op.width));
    expect(texts(f, 'výška otvoru')).toEqual([]);
  });

  it('ČSN 01 3420 / otvory: posun čísla (text-shift) posune i text pod čarou', () => {
    const { f, walls } = setup();
    const [o] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    const [d] = f.run('dimension.openings', { openingIds: [o], viewId: f.viewId });
    const k = dimensionDefaults(f.model.display.paperSizes);
    const a = layoutDimension(f.model, dim(f, d), 50, k)!;
    f.run('dimension.setTextShift', { dimensionIds: [d], shift: 1500 });
    const b = layoutDimension(f.model, dim(f, d), 50, k)!;
    expect(dist(a.textAt, b.textAt)).toBeCloseTo(1500);
    expect(dist(a.belowAt!, b.belowAt!)).toBeCloseTo(1500);
  });

  it('ČSN 01 3420 / otvory: okno v obloukové stěně se kótuje po oblouku', () => {
    const f = fixture();
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
    const [w] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(5000, 0), end: vec(-5000, 0), bulge: 0.5 },
    });
    const [o] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: 2000 });
    const [d] = f.run('dimension.openings', { openingIds: [o], viewId: f.viewId });
    expect('arc' in dim(f, d) && (dim(f, d) as { arc?: unknown }).arc).toBeTruthy();
    expect(texts(f, 'výška otvoru').map((x) => x.text)).toContain('1 200 (900)');
  });
});
