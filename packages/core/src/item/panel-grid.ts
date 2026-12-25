// Pole čalouněného panelu (STAV-nabytek-atyp / panel 6, maketa menu nábytku 4.9): řada a mřížka je jeden kus s počtem
// polí vedle sebe a nad sebou. Sedák z víc polí má pod nimi jednu společnou desku. Tady jen počty a míry; tvar skládá
// `gridShape` ze stejných polí.
import type { Vec3 } from '../covering/frame.ts';
import { templatePlan } from '../item-template/plan.ts';
import { boxMover, planSolid } from './shape-move.ts';
import type { ItemTemplate } from './templates/spec.ts';
import type { ItemBox, ItemParams, ItemShape } from './types.ts';

export interface PanelGrid {
  readonly cols: number;
  readonly rows: number;
  /** Mezera mezi poli (mm). */
  readonly gap: number;
}

/** Nejvíc polí jednoho panelu. */
export const MAX_FIELDS = 100;

/** Pole panelu; null = šablona řadu v jednom kusu neumí (vlastní tvar). */
export function gridOf(t: ItemTemplate | undefined, p: ItemParams): PanelGrid | null {
  if (!t?.panel?.grid) return null;
  return { cols: Number(p['cols'] ?? 1), rows: Number(p['rows'] ?? 1), gap: Number(p['gap'] ?? 0) };
}

export const fieldCount = (g: PanelGrid | null): number => (g ? g.cols * g.rows : 1);

/** Celková míra `n` polí. */
export const spanOf = (n: number, size: number, gap: number): number => n * size + (n - 1) * gap;

/** Kolik polí se vejde na `length` (nejmíň jedno). */
export const fitting = (length: number, size: number, gap: number): number =>
  Math.max(1, Math.floor((length + gap + 0.01) / (size + gap)));

/** Parametry jednoho pole (pro výpis a řadu). */
export const oneField = (p: ItemParams): ItemParams => ({ ...p, cols: 1, rows: 1, joined: false });

const CORNER_STEPS = 6;

/** Společná deska pod poli: obdélník se zaoblenými rohy. */
function commonBoard(w: number, h: number, t: number, r: number): ItemBox {
  const k = Math.min(r, w / 2, h / 2);
  const ring = [
    [w - k, h - k, 0],
    [k, h - k, 90],
    [k, k, 180],
    [w - k, k, 270],
  ].flatMap(([cx = 0, cz = 0, from = 0]) =>
    Array.from({ length: k > 0 ? CORNER_STEPS + 1 : 1 }, (_, i) => {
      const a = ((from + (i * 90) / CORNER_STEPS) * Math.PI) / 180;
      return { x: cx + k * Math.cos(a), z: cz + k * Math.sin(a) };
    }),
  );
  const at = (y: number): Vec3[] => ring.map((p) => ({ x: p.x, y, z: p.z }));
  return {
    ...{ x: 0, y: 0, z: 0, dx: w, dy: t, dz: h, role: 'board', layer: true },
    pieces: [{ a: at(0), b: at(t) }],
  };
}

const DONE = new WeakMap<ItemShape, Map<string, ItemShape>>();

/** Panel z polí `one`; `board` = tloušťka a rohy společné desky pod nimi (chybí = každé pole má svou). */
export function gridShape(
  one: ItemShape,
  g: PanelGrid,
  board?: { readonly t: number; readonly r: number },
): ItemShape {
  if (fieldCount(g) < 2) return one;
  const key = JSON.stringify([g, board]);
  const known = DONE.get(one) ?? new Map<string, ItemShape>();
  DONE.set(one, known);
  const old = known.get(key);
  if (old) return old;
  if (known.size > 20) known.clear();
  const [width, height] = [spanOf(g.cols, one.width, g.gap), spanOf(g.rows, one.height, g.gap)];
  const under = board?.t ?? 0;
  const boxes: ItemBox[] = under ? [commonBoard(width, height, under, board?.r ?? 0)] : [];
  for (let row = 0; row < g.rows; row++)
    for (let col = 0; col < g.cols; col++) {
      const [dx, dz] = [col * (one.width + g.gap), row * (one.height + g.gap)];
      const move = boxMover((p) => ({ x: p.x + dx, y: p.y + under, z: p.z + dz }));
      boxes.push(...one.boxes.map(move));
    }
  const out: ItemShape = {
    ...{ width, height, depth: one.depth + under, boxes },
    plan: templatePlan(boxes.map(planSolid), 'free', false),
  };
  known.set(key, out);
  return out;
}
