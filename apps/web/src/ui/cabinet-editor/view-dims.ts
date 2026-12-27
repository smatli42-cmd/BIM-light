// Kóty velké kresby editoru skříně (schválená maketa okna, R7 A): celková šířka, výška a hloubka a pod čelem
// řetěz světlých šířek přihrádek, v pevném odstupu od skříně (body obrázku, 12 = 1 rem). Číslo celkové kóty jde
// klikem přepsat jako dosud; světlé šířky jsou jen údaj. Rozměry dává jádro.
import { editorAutoDims, type Cabinet, type EditorDimTarget, type Model } from '@bim-light/core';
import { pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { Rect } from '../cabinet-panel/elevation.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import type { DimLabel } from './front-overlay.ts';
import { flipped } from './pic-map.ts';
import { columnSpans } from './view-shapes.ts';

export interface PicDim {
  readonly dir: 'h' | 'v';
  /** Konce v mm lokální soustavy (vodorovná x, svislá z). */
  readonly a: number;
  readonly b: number;
  /** Hrana skříně, od které se odsazuje (mm), a odstup kótovací čáry v bodech. */
  readonly edge: number;
  readonly off: number;
  readonly value: number;
  /** Vynášecí čáry ke skříni. */
  readonly ext: boolean;
  /** Co číslo mění; null = jen údaj. */
  readonly target: EditorDimTarget | null;
  /** Vybraná kóta (Delete ji smaže). */
  readonly on: boolean;
}

const ROW1 = 14;
const ROW2 = 38;
const ROW = 30;
const LEFT = 30;

type Base = Pick<PicDim, 'dir' | 'a' | 'b' | 'edge' | 'off'>;
const main = (d: Base, value: number, target: EditorDimTarget, on = false): PicDim => ({
  ...d,
  value,
  target,
  on,
  ext: true,
});

/** Hloubka v řezu je automatická kóta jádra: jde vybrat, smazat a obnovit. */
function depthInSection(m: Model, c: Cabinet, depth: number): PicDim[] {
  const d = editorAutoDims(m, c, 'section')[0];
  if (!d) return [];
  const on = pickedAutoDimsOf(c.id).includes(d.key);
  const [a, b] = flipped(c, 'section') ? [-depth, 0] : [0, depth];
  return [main({ dir: 'h', a, b, edge: 0, off: ROW }, depth, { kind: 'auto', key: d.key }, on)];
}

/** Kóty pohledu; `box` = obálka kresby (s lištami dolištování). */
export function viewDims(m: Model, c: Cabinet, kind: EditorViewKind, box: Rect): readonly PicDim[] {
  const k = c.corpus;
  if (!k) return [];
  const left = { dir: 'v', a: 0, edge: Math.min(0, box.x0), off: LEFT } as const;
  const height = main({ ...left, b: k.height }, k.height, { kind: 'height' });
  const across = (off: number) =>
    main({ dir: 'h', a: 0, b: k.width, edge: 0, off }, k.width, { kind: 'width' });
  if (kind === 'section') return [...depthInSection(m, c, k.depth), height];
  if (kind === 'plan') return [across(ROW), main({ ...left, b: k.depth }, k.depth, { kind: 'depth' })];
  const clear = columnSpans(c).map(([a, b]): PicDim => ({
    dir: 'h',
    a,
    b,
    edge: 0,
    off: ROW1,
    value: Math.round(b - a),
    ext: false,
    target: null,
    on: false,
  }));
  return [...clear, across(ROW2), height];
}

/** Poloviční šířka a výška čísla kóty pro klik (body). */
const HW = 20;
const HH = 9;

/** Klikací čísla kót na plátně (px); `u` = px na bod obrázku. */
export function dimLabels(dims: readonly PicDim[], at: Place, u: number): DimLabel[] {
  return dims.flatMap((d) => {
    if (!d.target) return [];
    const mid = (d.a + d.b) / 2;
    const h = d.dir === 'h';
    const [x, y] = h
      ? [at.x + mid * at.k, at.y - d.edge * at.k + (d.off + HH) * u]
      : [at.x + d.edge * at.k - (d.off + HW - 2) * u, at.y - mid * at.k];
    const p = (v: number) => (h ? { x: v, y: d.edge } : { x: d.edge, y: v });
    const dim = { a: p(d.a), b: p(d.b), dir: d.dir, at: d.edge, value: d.value, target: d.target };
    return [{ dim, x, y, hw: HW * u, hh: HH * u }];
  });
}
