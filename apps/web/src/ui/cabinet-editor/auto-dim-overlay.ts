// Automatické kóty v pohledu editoru skříně (připomínka uživatele – kóty 5): kreslí je jádro v kresbě
// pohledu (section-dims.ts); tady jen obdélníky jejich čísel pro klik a zvýraznění vybraných.
import { autoDimLength, editorAutoDims, type Cabinet, type EditorDim, type Model } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { SELECT } from '../../render/overlay.ts';
import { pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import { uiPx } from '../../session/ui-scale.ts';
import type { DimLabel } from './front-overlay.ts';

const cache = new WeakMap<Model, Map<string, EditorDim[]>>();

/** Kóty pohledu jako kóty editoru (cíl auto) – podle verze modelu. */
function dimsOf(m: Model, c: Cabinet, view: 'front' | 'section'): EditorDim[] {
  let byKey = cache.get(m);
  if (!byKey) cache.set(m, (byKey = new Map()));
  const k = `${c.id}|${view}`;
  let hit = byKey.get(k);
  if (!hit) {
    hit = editorAutoDims(m, c, view).map((d) => ({
      a: d.a,
      b: d.b,
      dir: d.vertical ? 'v' : 'h',
      at: d.vertical ? d.a.x : d.a.y,
      value: autoDimLength(d),
      target: { kind: 'auto', key: d.key },
    }));
    byKey.set(k, hit);
  }
  return hit;
}

/** Obdélník čísla kóty: nad vodorovnou kótovací čarou, vlevo od svislé (text je otočený). */
function label(v: Viewport, d: EditorDim): DimLabel {
  const [a, b] = [v.toScreen(d.a), v.toScreen(d.b)];
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const h = uiPx(14);
  const w = Math.max(uiPx(16), Math.min(uiPx(40), Math.hypot(b.x - a.x, b.y - a.y) / 2));
  return d.dir === 'h'
    ? { dim: d, x, y: y - h / 2, hw: w / 2, hh: h / 2 }
    : { dim: d, x: x - h / 2, y, hw: h / 2, hh: w / 2 };
}

/** Klikací čísla automatických kót a zvýraznění vybraných (modrý rámeček a kótovací čára). */
export function paintAutoDims(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
  view: 'front' | 'section',
): DimLabel[] {
  const pick = pickedAutoDimsOf(c.id);
  const labels = dimsOf(m, c, view).map((d) => label(v, d));
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 2;
  for (const l of labels) {
    if (l.dim.target.kind !== 'auto' || !pick.includes(l.dim.target.key)) continue;
    const [a, b] = [v.toScreen(l.dim.a), v.toScreen(l.dim.b)];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeRect(l.x - l.hw, l.y - l.hh, 2 * l.hw, 2 * l.hh);
  }
  return labels;
}
