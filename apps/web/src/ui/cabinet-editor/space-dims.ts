// Dočasné kóty vybrané přihrádky (průchod nábytkem 2026-12-27): v čele světlá šířka a výška, v řezu výška. Číslo jde
// klikem přepsat (cabinet.setSpaceSize): zadaná světlost drží, ostatní rovnoměrné si rozdělí zbytek.
import { dimOf, spaceDims, type Cabinet, type EditorDim, type Model, type SpaceDim } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX, SELECT } from '../../render/overlay.ts';
import { pickedSpacesOf } from '../../session/cabinet-board.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { dimStyle, paintDim, type DimLabel } from './front-overlay.ts';

/** Kudy kóta přihrádkou vede (podíl rozměru): mimo střed, kde jsou úchytky, spára dvířek a popisky. */
const AT = 0.25;

/** Kóty jediné vybrané přihrádky v pohledu; více přihrádek ani celé dělení je nemají. */
export function pickedSpaceDims(
  m: Model,
  c: Cabinet,
  kind: EditorViewKind,
): (EditorDim & { own: boolean })[] {
  const [path, more] = pickedSpacesOf(c.id);
  if (!path || more || kind === 'plan') return [];
  const [w, h] = spaceDims(c, path);
  if (!w || !h) return [];
  const make = (d: SpaceDim, a: [number, number], b: [number, number]) => ({
    ...dimOf(
      m,
      c,
      kind,
      [
        { x: a[0], y: a[1] },
        { x: b[0], y: b[1] },
      ],
      { kind: 'space', path: d.path },
    ),
    own: !!d.path,
  });
  if (kind === 'section') {
    const y = (c.corpus?.depth ?? 0) * AT;
    return [make(h, [y, h.a], [y, h.b])];
  }
  const [x, z] = [w.a + (w.b - w.a) * AT, h.a + (h.b - h.a) * AT];
  return [make(w, [w.a, z], [w.b, z]), make(h, [x, h.a], [x, h.b])];
}

/** Nakreslí kóty; ke kliknutí vrátí jen čísla, která jde změnit (nedělený směr je šedý údaj). */
export function paintSpaceDims(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
  kind: EditorViewKind,
): DimLabel[] {
  return pickedSpaceDims(m, c, kind).flatMap((d) => {
    dimStyle(ctx, d.own ? SELECT : AUX);
    const label = paintDim(ctx, v, d);
    return d.own ? [label] : [];
  });
}
