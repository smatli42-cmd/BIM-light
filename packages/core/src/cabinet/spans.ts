// Průhyb polic (navrh-editor-skrine 7.2 bod 1, E4b): jen hláška. Rozpětí mezi podporami nad limit tabulky
// → „Police d3: rozpětí 1 100 mm, pro DTD 18 doporučeno do 800 mm“. Tabulka jsou data projektu
// (`project.shelfSpans`, chybí = výchozí), upraví ji příkaz cabinet.setShelfSpans.
import type { Model } from '../model/types.ts';
import { fittingPlace } from './fitting-side.ts';
import { boardBox } from './frame.ts';
import { supportCount, supportXs } from './fittings.ts';
import { boardMaterialId } from './materials.ts';
import type { Board, Cabinet } from './types.ts';

/** Druh materiálu police pro tabulku rozpětí. */
export type ShelfMaterial = 'dtd' | 'mdf' | 'solid' | 'glass';
export const SHELF_MATERIALS: readonly ShelfMaterial[] = ['dtd', 'mdf', 'solid', 'glass'];
export const SHELF_MATERIAL_NAMES: Readonly<Record<ShelfMaterial, string>> = {
  dtd: 'DTD',
  mdf: 'MDF',
  solid: 'masiv',
  glass: 'sklo',
};

/** Řádek tabulky: police z materiálu tloušťky aspoň `thickness` vydrží rozpětí `maxSpan` (mm). */
export interface ShelfSpanRule {
  readonly material: ShelfMaterial;
  readonly thickness: number;
  readonly maxSpan: number;
}

/** Výchozí tabulka (zatížení knihami, zvyklost výrobců nábytku). */
export const SHELF_SPANS: readonly ShelfSpanRule[] = [
  { material: 'dtd', thickness: 18, maxSpan: 800 },
  { material: 'dtd', thickness: 25, maxSpan: 1000 },
  { material: 'mdf', thickness: 19, maxSpan: 750 },
  { material: 'solid', thickness: 20, maxSpan: 900 },
  { material: 'glass', thickness: 8, maxSpan: 600 },
];

const SHELF_ROLES = new Set(['shelfFixed', 'shelfAdjustable', 'glass']);

/** Druh materiálu dílce: role sklo, jinak podle názvu materiálu (MDF, masiv), ostatní DTD. */
export function shelfMaterial(m: Model, c: Cabinet, b: Board): ShelfMaterial {
  if (b.role === 'glass') return 'glass';
  const id = boardMaterialId(c, b);
  const name = (id && m.materials[id]?.name) || '';
  if (/mdf/i.test(name)) return 'mdf';
  if (/masiv|spárovk|smrk|buk|jasan/i.test(name) && !/ltd|dtd|lamin/i.test(name)) return 'solid';
  return 'dtd';
}

/** Řádek tabulky pro desku: největší tloušťka do tloušťky desky, jinak nejtenčí řádek materiálu. */
export function spanRule(
  rules: readonly ShelfSpanRule[],
  mat: ShelfMaterial,
  t: number,
): ShelfSpanRule | null {
  const own = rules.filter((r) => r.material === mat).sort((a, b) => a.thickness - b.thickness);
  return [...own].reverse().find((r) => r.thickness <= t + 0.01) ?? own[0] ?? null;
}

export interface ShelfSpan {
  readonly boardId: string;
  readonly span: number;
  readonly limit: number | null;
  readonly material: ShelfMaterial;
  readonly ok: boolean;
  /** Hláška (jen když je rozpětí nad limitem). */
  readonly message: string | null;
}

/** Tisíce oddělené mezerou („1 100“). */
const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Rozpětí police: mezi konzolemi / trny, bez nich a na jedné celá délka (police mezi boky). */
function spanOf(c: Cabinet, b: Board): number {
  const own = (c.fittings ?? []).filter((f) => f.host === b.id && (f.kind === 'bracket' || f.kind === 'pin'));
  if (!own[0]) return boardBox(b).dx;
  // Police přichycená bokem má podpory podél hloubky.
  const k = fittingPlace(c, b, own[0]).box;
  const xs = own.flatMap((f) => supportXs(k, supportCount(f, k))).sort((a, z) => a - z);
  // Jedna podpora rozpětí nemá: police visí celou délkou.
  if (xs.length < 2) return k.dx;
  return Math.max(...xs.slice(1).map((x, i) => x - (xs[i] as number)), 0);
}

/** Rozpětí všech vodorovných polic skříně a hlášky průhybu. */
export function shelfSpans(m: Model, c: Cabinet): ShelfSpan[] {
  const rules = m.project.shelfSpans ?? SHELF_SPANS;
  return c.boards
    .filter((b) => b.orientation === 'flat' && SHELF_ROLES.has(b.role))
    .map((b) => {
      const material = shelfMaterial(m, c, b);
      const rule = spanRule(rules, material, b.thickness);
      const span = Math.round(spanOf(c, b));
      const ok = !rule || span <= rule.maxSpan;
      const what = `${SHELF_MATERIAL_NAMES[material]} ${mm(b.thickness)}`;
      const message = ok
        ? null
        : `Police ${b.id}: rozpětí ${mm(span)} mm, pro ${what} doporučeno do ${mm(rule?.maxSpan ?? 0)} mm`;
      return { boardId: b.id, span, limit: rule?.maxSpan ?? null, material, ok, message };
    });
}
