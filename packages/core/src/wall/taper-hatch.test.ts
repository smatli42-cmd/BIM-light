// Šrafa v lichoběžníkové stěně (připomínka uživatele 2026-12-01, STAV-steny-tvar Rozhodl Code 15–17).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';

type HatchP = Extract<Primitive, { kind: 'hatch' }>;

/** Stěna 0 → 6000 po ose x, tloušťka nahoru; vrací šrafu izolace. */
function hatches(type: string, start: number, end: number, variableInsulation = false) {
  const f = fixture();
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
  const typeId = f.type(type);
  if (variableInsulation) {
    const layers = f.model.wallTypes[typeId]!.bands[0]!.layers;
    const i = layers.findIndex((l) => l.function === 'insulation');
    f.run('wallType.updateLayer', { typeId, layerIndex: i, variable: 'slope' });
  }
  f.line({ x: 0, y: 0 }, { x: 6000, y: 0 }, { typeId, thicknessStart: start, thicknessEnd: end });
  return drawView(f.model, f.viewId).primitives.filter((p): p is HatchP => p.kind === 'hatch');
}

const insulation = (type: string, start: number, end: number, variable = false) =>
  hatches(type, start, end, variable).find((h) => h.hatch.id === 'hatch.tepelna-izolace')!;

/** Nejnižší a nejvyšší y křivky v okolí x (± 60 mm, aspoň jedna smyčka). */
const yRange = (pts: readonly Vec2[], x: number): [number, number] => {
  const ys = pts.filter((p) => Math.abs(p.x - x) < 60).map((p) => p.y);
  return [Math.min(...ys), Math.max(...ys)];
};

describe('STAV-steny-tvar / šrafa izolace v lichoběžníkové stěně', () => {
  it('proměnné zdivo (465 → 615): izolace 150 mm se posune ven, vlnovka ji vyplní po celé délce', () => {
    const pts = insulation('Obvodová zateplená 465', 465, 615).curves!.flat();
    // Izolace: na začátku 315–465, na konci 465–615 (zdivo 300 → 450).
    const [a0, a1] = yRange(pts, 300);
    expect(a0).toBeCloseTo(315 + 7.5, -1);
    expect(a1).toBeCloseTo(465 + 7.5, -1);
    const [b0, b1] = yRange(pts, 5700);
    expect(b0).toBeCloseTo(465 - 7.5, -1);
    expect(b1).toBeCloseTo(615 - 7.5, -1);
  });

  it('proměnná izolace (spádová, 150 → 300): výška smyček podle místní tloušťky, rozteč stálá', () => {
    const pts = insulation('Obvodová zateplená 465', 465, 615, true).curves!.flat();
    const [a0, a1] = yRange(pts, 200);
    const [b0, b1] = yRange(pts, 5800);
    expect(a1 - a0).toBeLessThan(b1 - b0 - 100);
    // Rozteč: body nejblíž vnitřnímu líci (a ≈ 0) mají stejné rozestupy na začátku i na konci.
    const bottoms = (x0: number, x1: number, y: (x: number) => number) =>
      pts.filter((p, i) => p.x > x0 && p.x < x1 && p.y < y(p.x) + 0.5 && (pts[i - 1]?.y ?? 1e9) > p.y);
    const gaps = (q: Vec2[]) => q.slice(1).map((p, i) => p.x - (q[i] as Vec2).x);
    const g0 = gaps(bottoms(0, 2000, () => 315));
    const g1 = gaps(bottoms(4000, 6000, () => 315));
    expect(g0.length).toBeGreaterThan(2);
    expect(Math.abs((g0[0] ?? 0) - (g1[0] ?? 0))).toBeLessThan(1);
  });

  it('ostatní šrafy v proměnné vrstvě (zdivo) mají pevnou velikost na papíře a jen se oříznou obrysem klínu', () => {
    const zdivo = hatches('Obvodová zateplená 465', 465, 615).find((h) => h.hatch.id === 'hatch.zdivo');
    expect(zdivo?.curves).toBeUndefined();
    // Obrys zdiva: na začátku 15–315, na konci 15–465 (šikmá hrana k izolaci).
    const ys = zdivo!.polygon.filter((p) => p.x > 5900).map((p) => p.y);
    expect(Math.max(...ys)).toBeCloseTo(465, -1);
  });
});
