// Polární pole a mřížka (ED1; AutoCAD ARRAY polární / obdélníkové, Archicad Násobit): kopie kolem středu
// po úhlu (otočené, nebo jen posunuté) a kopie v řadách × sloupcích. Výběr jen z 2D kresby se násobí
// v souřadnicích vlastníka (draft-only.ts); ostatní výběr společnou službou K1 jako Otočit kopií.
import { translateShape, shapeVertices } from '../../drafting/transform.ts';
import type { Similarity } from '../../group/placement.ts';
import { regroupCopies, type GroupCopyMode } from '../../group/regroup.ts';
import type { Model } from '../../model/types.ts';
import { selectionGrips } from '../../transform/registry.ts';
import { copySelectionBy } from '../../transform/shape-registry.ts';
import type { SelectionIds, Vec3 } from '../../transform/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { bySimilarity, draftOnly, draftsCenter, mapDrafts } from './draft-only.ts';
import { dropAboveRoof } from '../cabinet/drop-hidden.ts';
import { copyWithGroups, pickSelection } from './move-copy.ts';

const MAX = 500;

export interface PolarParams {
  center: { x: number; y: number };
  count: number;
  angleDeg?: number;
  rotate?: boolean;
}

export interface GridParams {
  rows: number;
  columns: number;
  dx: number;
  dy: number;
}

export const POLAR_SCHEMA: JsonSchema = S.object(
  {
    center: S.point,
    count: { type: 'integer', minimum: 1, maximum: MAX, description: 'počet kopií (bez originálu)' },
    angleDeg: S.number('celkový úhel pole (°, výchozí 360 = kopie rovnoměrně dokola)'),
    rotate: { type: 'boolean', description: 'otáčet kopie (výchozí true)' },
  },
  ['center', 'count'],
);

export const GRID_SCHEMA: JsonSchema = S.object(
  {
    rows: { type: 'integer', minimum: 1, maximum: MAX, description: 'počet řad (y)' },
    columns: { type: 'integer', minimum: 1, maximum: MAX, description: 'počet sloupců (x)' },
    dx: S.number('rozteč sloupců (mm)'),
    dy: S.number('rozteč řad (mm)'),
  },
  ['rows', 'columns', 'dx', 'dy'],
);

/** Úhly kopií: 360° = count + 1 položek rovnoměrně dokola; jinak originál až celkový úhel. */
export function polarAngles(p: PolarParams): number[] {
  const total = p.angleDeg ?? 360;
  const step = Math.abs(Math.abs(total) - 360) < 1e-9 ? total / (p.count + 1) : total / p.count;
  return Array.from({ length: p.count }, (_, i) => step * (i + 1));
}

/** Vektory mřížky (bez originálu v řadě 0, sloupci 0). */
export function gridVectors(g: GridParams): Vec3[] {
  if (g.rows * g.columns < 2 || g.rows * g.columns > MAX + 1) fail('invalid', `Mřížka 2–${MAX + 1} položek`);
  const out: Vec3[] = [];
  for (let r = 0; r < g.rows; r++)
    for (let c = 0; c < g.columns; c++) if (r || c) out.push({ x: c * g.dx, y: r * g.dy, z: 0 });
  return out;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Otočení kolem středu (rotate) nebo posun středu výběru po kružnici. */
function polarTransforms(p: PolarParams, from: { x: number; y: number }): Similarity[] {
  const c = p.center;
  return polarAngles(p).map((deg) => {
    const cos = Math.cos(rad(deg));
    const sin = Math.sin(rad(deg));
    const rot = {
      x: c.x + cos * (from.x - c.x) - sin * (from.y - c.y),
      y: c.y + sin * (from.x - c.x) + cos * (from.y - c.y),
    };
    if (p.rotate === false)
      return { rotationDeg: 0, mirrored: false, x: rot.x - from.x, y: rot.y - from.y, z: 0 };
    // q → R·q + t, kde t = c − R·c (otočení kolem středu).
    return {
      rotationDeg: deg,
      mirrored: false,
      x: c.x - (cos * c.x - sin * c.y),
      y: c.y - (sin * c.x + cos * c.y),
      z: 0,
    };
  });
}

type Sel = SelectionIds & { groups?: GroupCopyMode };

export function polarCopies(model: Model, p: Sel, polar: PolarParams, ctx: CommandContext) {
  const sel = pickSelection(p);
  const drafts = draftOnly(sel);
  if (drafts) {
    const ts = polarTransforms(polar, draftsCenter(model, drafts, shapeVertices));
    return mapDrafts(model, drafts, ts.map(bySimilarity), true, ctx);
  }
  const grips = selectionGrips(model, sel).map((g) => g.point);
  const n = Math.max(grips.length, 1);
  const mid = { x: grips.reduce((s, q) => s + q.x, 0) / n, y: grips.reduce((s, q) => s + q.y, 0) / n };
  const ts = polarTransforms(polar, mid);
  const r = dropAboveRoof(model, copySelectionBy(model, sel, ts, ctx), ctx);
  const ids = Object.values(sel).flatMap((x) => [...(x ?? [])]);
  return {
    model: regroupCopies(model, r.model, ids, ts, r.maps, p.groups ?? 'linked', ctx),
    created: r.created,
    notes: r.notes,
  };
}

/** Mřížka: výběr jen z kresby v souřadnicích vlastníka, jinak společná kopie o vektory. */
export function gridCopies(model: Model, p: Sel, grid: GridParams, ctx: CommandContext) {
  const vs = gridVectors(grid);
  const drafts = draftOnly(pickSelection(p));
  if (!drafts) return copyWithGroups(model, p, vs, ctx);
  return mapDrafts(
    model,
    drafts,
    vs.map((v) => (s) => translateShape(s, v)),
    true,
    ctx,
  );
}
