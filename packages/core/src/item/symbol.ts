// Půdorysná značka typu předmětu (STAV-predmety P2 2–3, Rozhodl Code 8): vlastní značka typu pro podrobnost,
// jinak generovaná ze šablony. Vlastní se natáhne z velikosti, ve které byla nakreslená, na rozměr kusu
// (Archicad: natahovací 2D symbol). Oblouky se pro kresbu rozloží na body (natažený oblouk = elipsa).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { itemShape, itemTypeOf } from './frame.ts';
import { cutRing } from './seating/opening.ts';
import { underPlan } from './seating/plan.ts';
import { typeTemplate, type TemplateHolder } from './template-for.ts';
import type {
  CustomSymbol,
  Item,
  ItemShape,
  ItemType,
  SymbolDetail,
  SymbolLineRole,
  SymbolShape,
} from './types.ts';
import { fullParams } from './templates/index.ts';

const SEGMENTS = 32;

/** Body oblouku (úhly ve stupních proti směru hodin). */
export function arcPoints(c: Vec2, r: number, from: number, to: number): Vec2[] {
  const sweep = Math.max(-360, Math.min(360, to - from));
  const n = Math.max(2, Math.ceil((Math.abs(sweep) / 360) * SEGMENTS));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + (sweep * i) / n) * Math.PI) / 180;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
  });
}

/** Značka typu v jeho výchozích parametrech: vlastní, nebo generovaná ze šablony. */
export function typeSymbol(t: ItemType, detail: SymbolDetail, m: TemplateHolder = {}) {
  const own = t.planSymbols?.[detail];
  if (own) return { custom: true, ...own };
  const tpl = typeTemplate(m, t);
  const s = tpl.build(fullParams(tpl, t.params));
  // Čáry šablony nesou `kind: 'line'` jako uložené tvary – editor i AI je pak pošlou zpět beze změny.
  const shapes = s.plan[detail].map((x): SymbolShape => (x.kind ? x : { ...x, kind: 'line' }));
  return { custom: false, width: s.width, depth: s.depth, shapes };
}

/**
 * Podklad editoru značky (připomínka uživatele 2026-12-12, P3 1): půdorysný průmět všech hran 3D těles typu
 * natažený na rozměr značky `width` × `depth`. Tělesa jsou kvádry v osách předmětu, takže průmět všech hran
 * = obdélník každého tělesa (svislé hrany padnou do rohů). Jen pro kreslení – neukládá se ani nekreslí.
 */
export function symbolUnderlay(t: ItemType, width: number, depth: number, m: TemplateHolder = {}): Vec2[][] {
  const tpl = typeTemplate(m, t);
  const s = tpl.build(fullParams(tpl, t.params));
  const [sx, sy] = [width / s.width, depth / s.depth];
  return s.boxes
    .filter((b) => b.dx > 0 && b.dy > 0 && b.dz > 0)
    .map((b) => [
      { x: b.x * sx, y: b.y * sy },
      { x: (b.x + b.dx) * sx, y: b.y * sy },
      { x: (b.x + b.dx) * sx, y: (b.y + b.dy) * sy },
      { x: b.x * sx, y: (b.y + b.dy) * sy },
    ]);
}

/** Tvar čáry / výplně kusu jako body v soustavě předmětu (natažené na rozměr kusu). */
export type FlatShape =
  | {
      readonly kind: 'line';
      readonly points: Vec2[];
      readonly closed: boolean;
      readonly role: SymbolLineRole;
    }
  | { readonly kind: 'fill'; readonly points: Vec2[]; readonly holes?: Vec2[][] };

export function flatten(shapes: readonly SymbolShape[], sx = 1, sy = 1): FlatShape[] {
  const k = (p: Vec2) => ({ x: p.x * sx, y: p.y * sy });
  return shapes.map((s) => {
    if (s.kind === 'fill')
      return {
        kind: 'fill',
        points: s.points.map(k),
        ...(s.holes && { holes: s.holes.map((h) => h.map(k)) }),
      };
    if (s.kind === 'arc')
      return {
        kind: 'line',
        points: arcPoints(s.center, s.r, s.from, s.to).map(k),
        closed: false,
        role: s.role,
      };
    return { kind: 'line', points: s.points.map(k), closed: s.closed, role: s.role };
  });
}

/** Je uložená značka použitelná (kladná konečná velikost, pole tvarů)? Poškozený soubor ji jinak shodí. */
export function symbolSound(sym: CustomSymbol | undefined): boolean {
  const ok = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  return !!sym && ok(sym.width) && ok(sym.depth) && Array.isArray(sym.shapes) && sym.shapes.every(shapeSound);
}

const isPt = (p: unknown) =>
  !!p && typeof p === 'object' && Number.isFinite((p as Vec2).x) && Number.isFinite((p as Vec2).y);

/** Tvar ze souboru má body / střed a poloměr, které kresba potřebuje. */
function shapeSound(s: SymbolShape): boolean {
  if (!s || typeof s !== 'object') return false;
  if (s.kind === 'arc')
    return isPt(s.center) && [s.r, s.from, s.to].every(Number.isFinite) && Math.abs(s.to - s.from) <= 360;
  const holes = s.kind === 'fill' ? (s.holes ?? []) : [];
  return Array.isArray(holes) && [s.points, ...holes].every((r) => Array.isArray(r) && r.every(isPt));
}

/**
 * Značka kusu pro podrobnost: vlastní značka typu natažená na kus, jinak generovaná z parametrů kusu. Kus pod deskou
 * ukáže jen to, co je vidět otvorem (item/seating/plan.ts).
 */
export function itemPlanShapes(m: Model, it: Item, detail: SymbolDetail, shape?: ItemShape | null) {
  const s = shape ?? itemShape(m, it);
  if (!s) return [];
  const own = itemTypeOf(m, it)?.planSymbols?.[detail];
  // Poškozená vlastní značka (celistvost ji ohlásí) = kreslí se generovaná.
  const shapes =
    !own || !symbolSound(own)
      ? flatten(s.plan[detail])
      : flatten(own.shapes, s.width / own.width, s.depth / own.depth);
  return s.seat?.kind === 'under' ? underPlan(shapes, (s.cuts ?? []).map(cutRing), detail) : shapes;
}
