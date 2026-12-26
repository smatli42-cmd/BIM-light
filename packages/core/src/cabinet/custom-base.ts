// Vlastní podnož stolu (STAV-tvary-3d D 2–4): jedna uprostřed desky, nebo dvě stejné na koncích (druhá zrcadlená).
// Převezme šířku a hloubku desky bez odsazení a výšku pod desku; kulatý stůl má podnož ve vepsaném čtverci.
// Míru, kterou šablona drží pevnou, stůl nemění – pevná výška naopak určí výšku stolu.
import type { Model } from '../model/types.ts';
import { fittedPart, fittedProblem, placePart, type FittedPart, type PlacedPart } from './custom-part.ts';
import type { CabinetFrame } from './frame.ts';
import { roleThickness } from './roles.ts';
import { insideFactor } from './table-outline.ts';
import { insetSideOf, TABLE_INSET, TABLE_TOP, type ShapedTable } from './table.ts';
import type { Cabinet } from './types.ts';

type Roles = Cabinet['roles'];

export const BASE_PREFIX = 'base:';
export const isBaseId = (id: string): boolean => id.startsWith(BASE_PREFIX);

const under = (roles: Roles, p: ShapedTable) => p.height - roleThickness(roles, 'tableTop');

/** Prostor podnože pod deskou; dvě podnože šířku nepřebírají (rám na konci stolu je úzký). */
function room(roles: Roles, p: ShapedTable) {
  const inset = p.inset ?? TABLE_INSET;
  const height = under(roles, p);
  if (p.shape === 'round') {
    const side = Math.max(0, Math.round((p.width / 2 - inset) * Math.SQRT2));
    return { width: side, depth: side, height };
  }
  // Zaoblená a oválná deska: podnož se zmenší, aby pod ní nečněla (dvě na koncích se zmenší jen do hloubky).
  const half = { x: p.width / 2 - inset, y: p.depth / 2 - insetSideOf(p) };
  const s = insideFactor(p.outline, p.width, p.depth, half, Math.min(inset, insetSideOf(p)));
  const depth = Math.round(2 * half.y * s);
  return p.baseCount === 2 ? { depth, height } : { width: Math.round(2 * half.x * s), depth, height };
}

export const customBase = (m: Model, roles: Roles, p: ShapedTable): FittedPart | null =>
  p.base === 'custom' ? fittedPart(m, p.baseTypeId, 'tableBase', room(roles, p)) : null;

/** Stůl s výškou podle podnože, když ji šablona nepřizpůsobí (deska nesmí viset ve vzduchu). */
export function levelTable(m: Model, roles: Roles, p: ShapedTable): ShapedTable {
  const h = customBase(m, roles, p)?.shape.height ?? 0;
  if (h <= 0 || Math.abs(h - under(roles, p)) < 0.5) return p;
  return { ...p, height: Math.round((h + roleThickness(roles, 'tableTop')) * 10) / 10 };
}

/** Proč vlastní podnož pod desku nejde; null = v pořádku. */
export function customBaseProblem(m: Model, roles: Roles, p: ShapedTable): string | null {
  const x = customBase(m, roles, p);
  if (!x) return 'Vlastní podnož potřebuje typ ze šablony, která slouží jako podnož stolu';
  const why = fittedProblem(x);
  if (why) return why;
  const { width, depth } = x.shape;
  const n = p.baseCount ?? 1;
  if (n === 2 && p.shape === 'round') return 'Kulatý stůl má jen jednu podnož';
  const size = `${Math.round(width)} × ${Math.round(depth)} mm`;
  if (n === 2 && 2 * (width + (p.inset ?? TABLE_INSET)) > p.width)
    return `Dvě podnože ${x.type.name} (${size}) se pod desku nevejdou – zvol jednu nebo delší stůl`;
  const over =
    p.shape === 'round' ? Math.hypot(width, depth) > p.width + 1 : width > p.width || depth > p.depth;
  return over ? `Podnož ${x.type.name} (${size}) je větší než deska stolu` : null;
}

/** Usazené podnože stolu. */
export function tableBases(m: Model, c: Cabinet, f: CabinetFrame): PlacedPart[] {
  const t = c.table;
  const top = c.boards.find((b) => b.gen === TABLE_TOP);
  const x = t && customBase(m, c.roles, { ...t, outline: t.shape === 'rect' ? top?.outline : undefined });
  if (!t || !x) return [];
  const { width: w, depth: d } = x.shape;
  const inset = t.inset ?? TABLE_INSET;
  const back = (t.depth + d) / 2;
  const hostId = top?.id ?? '';
  const at = (i: number, left: number, mirrored = false) =>
    placePart(
      f,
      { id: `${BASE_PREFIX}${i}`, mount: 'tableBase', type: x.type, shape: x.shape, hostId },
      { x: left, back, z: 0, mirrored },
    );
  return t.baseCount === 2 ? [at(1, inset), at(2, t.width - inset - w, true)] : [at(1, (t.width - w) / 2)];
}
