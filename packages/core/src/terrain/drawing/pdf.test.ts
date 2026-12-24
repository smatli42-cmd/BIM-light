// PDF a plocha mají stejné čáry terénu (navrh-teren T1b 7): výkres bere kresbu půdorysu, řezu i pohledu beze změny a
// zápis do PDF žádnou čáru nevynechá ani nezdvojí a drží pero, barvu a typ čáry.
import { describe, expect, it } from 'vitest';
import type { Drawing } from '../../drawing/primitives.ts';
import { sequentialIds } from '../../ids/global-id.ts';
import { palette } from '../../pdf/colors.ts';
import { Content } from '../../pdf/content.ts';
import { paintDrawing, type PaintTarget } from '../../pdf/paint.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { drawSection } from '../../section/draw.ts';
import { sourceDrawing, type Box } from '../../sheet/source.ts';
import { penWidthMm } from '../../style/pens.ts';
import type { PenTable } from '../../style/types.ts';
import { drawView } from '../../view/draw-view.ts';
import { PLAN_ROLES, TERRAIN_ROLE } from './look.ts';

const sample = findSample('teren-vykresy');
if (!sample) throw new Error('chybí ukázka teren-vykresy');
const built = buildSample(sample, sequentialIds());
/** Na výkres jdou jen uložené pohledy. */
const views = Object.values(built.views).map((v) => [v.id, { ...v, saved: true }] as const);
const m = { ...built, views: Object.fromEntries(views) };

const LINES: ReadonlySet<string> = new Set([...PLAN_ROLES, ...Object.values(TERRAIN_ROLE)]);
const terrain = (d: Drawing) => d.primitives.filter((p) => p.kind === 'line' && LINES.has(p.source.role));

/** Zápis čar terénu na stránku tak, jak ho dělá export PDF. */
function strokes(d: Drawing, box: Box, pens: PenTable): string[] {
  const out = new Content({ layer: (n) => n, alpha: () => 'A' }, false);
  const at = (p: { x: number; y: number }) => ({
    x: (p.x - box.min.x) / d.scale,
    y: (box.max.y - p.y) / d.scale,
  });
  const max = at({ x: box.max.x, y: box.min.y });
  const clip = { x0: 0, y0: 0, x1: max.x, y1: max.y };
  const target = { out, palette: palette('color'), pens, at, scale: d.scale, clip, layersOf: () => [] };
  paintDrawing(target as unknown as PaintTarget, { ...d, primitives: terrain(d) });
  return out.toString().split('\n');
}

describe('navrh-teren T1b 7: PDF a plocha mají stejné čáry', () => {
  const view = Object.values(m.views).find((v) => !v.kind && terrain(drawView(m, v.id)).length);
  const sections = Object.values(m.sections).filter((s) => terrain(drawSection(m, s.id)).length);
  const cases = [
    {
      name: 'půdorys',
      source: { kind: 'view', id: view?.id ?? '' },
      screen: () => drawView(m, view?.id ?? ''),
    },
    ...sections.map((s) => ({
      name: s.name,
      source: { kind: 'section', id: s.id } as const,
      screen: () => drawSection(m, s.id),
    })),
  ] as const;

  it('navrh-teren T1b 7: ukázka má terén v půdorysu, v řezu i ve všech čtyřech pohledech', () => {
    expect(view).toBeDefined();
    expect(sections.map((s) => s.kind).sort()).toEqual([...Array(4).fill('elevation'), 'section']);
  });

  for (const c of cases)
    it(`navrh-teren T1b 7: ${c.name} – výkres i PDF mají čáry terénu z plochy`, () => {
      const onSheet = sourceDrawing(m, c.source);
      if (!onSheet) throw new Error('kresba na výkrese chybí');
      const screen = terrain(c.screen());
      expect(terrain(onSheet)).toEqual(screen);
      // Všechno na papíře: rámeček kolem všech bodů terénu (výkres ho pak ořízne).
      const pts = screen.flatMap((p) => (p.kind === 'line' ? p.points : []));
      const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
      const all: Box = {
        min: { x: Math.min(...xs), y: Math.min(...ys) },
        max: { x: Math.max(...xs), y: Math.max(...ys) },
      };
      const pens = m.display.penTable;
      const ops = strokes(onSheet, all, pens);
      expect(ops.filter((o) => o === 'S')).toHaveLength(screen.length);
      const widths = new Set(ops.filter((o) => o.endsWith(' w')).map((o) => Number(o.slice(0, -2))));
      const wanted = new Set(
        screen.map((p) => (p.kind === 'line' ? penWidthMm(pens, p.stroke.pen, onSheet.scale) : 0)),
      );
      expect([...widths].sort()).toEqual([...wanted].sort());
    });
});
