// Čitelnost výkresů domu s podkrovím (zadání ukázky 2026-12-22, část 3): kóty, popisky, čísla místností a značky
// řezů se nepřekrývají mezi sebou, neleží přes nábytek a neprochází jimi čára kóty ani řezu.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Vec2 } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { boxesMeet, boxOfPts, type Box2 } from '../stair/clash-geom.ts';
import { drawing, model, pieces } from './loft-house-test-kit.ts';
import { inside } from './loft-house-test-walk.ts';

type Text = Extract<Primitive, { kind: 'text' }>;
type Line = Extract<Primitive, { kind: 'line' }>;

/**
 * Rámeček textu v mm modelu; o desetinu menší než řádek, ať se nepočítá pouhý dotyk. `gap` = plný rámeček
 * s okrajem v mm papíru (odstup popisků různých prvků).
 */
function textBox(t: Text, scale: number, gap?: number): Box2 {
  const grow = gap === undefined ? 0 : 2 * gap * scale;
  const h = t.heightMm * scale * (gap === undefined ? 0.9 : 1) + grow;
  // textWidth je horní odhad; skutečná šířka číslic a písmen je asi o osminu menší.
  const w = textWidth(t.text, t.heightMm) * scale * (gap === undefined ? 0.87 * 0.95 : 1) + grow;
  const x0 = t.align === 'left' ? 0 : t.align === 'right' ? -w : -w / 2;
  const [c, s] = [Math.cos(t.angle), Math.sin(t.angle)];
  const corners = [[x0, -h / 2], [x0 + w, -h / 2], [x0 + w, h / 2], [x0, h / 2]] as const; // prettier-ignore
  return boxOfPts(corners.map(([x, y]) => ({ x: t.at.x + x * c - y * s, y: t.at.y + x * s + y * c })));
}

/** Prochází úsečka rámečkem? */
function crosses(a: Vec2, b: Vec2, k: Box2): boolean {
  let [t0, t1] = [0, 1];
  for (const axis of ['x', 'y'] as const) {
    const d = b[axis] - a[axis];
    if (Math.abs(d) < 1e-9) {
      if (a[axis] < k.min[axis] || a[axis] > k.max[axis]) return false;
      continue;
    }
    const [u, v] = [(k.min[axis] - a[axis]) / d, (k.max[axis] - a[axis]) / d];
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 < t1;
}
const lineCrosses = (l: Line, k: Box2) =>
  l.points.some((p, i) => {
    const q = l.points[i + 1] ?? (l.closed ? l.points[0] : undefined);
    return q !== undefined && crosses(p, q, k);
  });

const texts = (list: readonly Primitive[], scale: number) =>
  list.flatMap((p) => (p.kind === 'text' ? [{ t: p, box: textBox(p, scale) }] : []));

function overlaps(name: string, list: readonly Primitive[], scale: number): string[] {
  const all = texts(list, scale);
  return all.flatMap((a, i) =>
    all
      .slice(i + 1)
      .filter((b) => boxesMeet(a.box, b.box))
      .map((b) => `${name}: ${a.t.text} × ${b.t.text}`),
  );
}

describe('ukázka dum-podkrovi / texty výkresů', () => {
  it('texty se nepřekrývají – půdorysy všech sad, řezy a pohledy', () => {
    const plans = Object.values(model.views).filter((v) => /podkroví|1\.NP/i.test(v.name));
    const bad = [
      ...plans.flatMap((v) => overlaps(v.name, drawing(v.name), v.scale)),
      ...Object.values(model.sections).flatMap((s) =>
        overlaps(s.name, drawSection(model, s.id).primitives, s.scale),
      ),
    ];
    expect(plans.length).toBeGreaterThanOrEqual(6);
    expect(bad).toEqual([]);
  });

  it.each(['Půdorys 1.NP', 'Půdorys podkroví'])(
    '%s: čísla místností mají od popisků oken a dveří odstup aspoň 0,5 mm na papíře',
    (name) => {
      const scale = Object.values(model.views).find((v) => v.name === name)?.scale ?? 50;
      const all = drawing(name).flatMap((p) =>
        p.kind === 'text' ? [{ t: p, id: p.source.elementId ?? '', box: textBox(p, scale, 0.25) }] : [],
      );
      const stamps = all.filter((a) => model.rooms[a.id]);
      const tags = all.filter((a) => model.openings[a.id] ?? model.slabOpenings[a.id]);
      expect(Math.min(stamps.length, tags.length)).toBeGreaterThan(10);
      const bad = stamps.flatMap((a) => tags.filter((b) => boxesMeet(a.box, b.box)).map((b) => [a, b]));
      expect(bad.map(([a, b]) => `${a?.t.text} × ${b?.t.text}`)).toEqual([]);
    },
  );

  it.each(['Půdorys 1.NP', 'Půdorys podkroví'])(
    '%s: texty neleží přes nábytek, kótu ani čáru řezu',
    (name) => {
      const list = drawing(name);
      const scale = Object.values(model.views).find((v) => v.name === name)?.scale ?? 50;
      const furniture = new Set([...Object.keys(model.items), ...Object.keys(model.cabinets)]);
      const guides = new Set([...Object.keys(model.dimensions), ...Object.keys(model.sections)]);
      const lines = list.filter(
        (p): p is Line =>
          p.kind === 'line' &&
          (furniture.has(p.source.elementId ?? '') || guides.has(p.source.elementId ?? '')),
      );
      const storeyId = Object.values(model.views).find((v) => v.name === name)?.storeyId;
      const rings = pieces.filter((p) => p.storeyId === storeyId).flatMap((p) => p.solids.map((s) => s.hull));
      expect(lines.length).toBeGreaterThan(50);
      expect(rings.length).toBeGreaterThan(50);
      const bad = texts(list, scale)
        .filter(({ t }) => !furniture.has(t.source.elementId ?? ''))
        .filter(
          ({ t, box }) =>
            lines.some((l) => l.source.elementId !== t.source.elementId && lineCrosses(l, box)) ||
            rings.some((r) => inside({ x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2 }, r)),
        );
      expect(bad.map(({ t }) => `${t.text} (${t.source.role})`)).toEqual([]);
    },
  );
});
