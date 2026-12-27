// Přichytávání nábytku (připomínka uživatele 2026-12-11, Revit / Archicad): při vkládání i přesunu se skříň
// přichytí k líci stěny (záda, bok v rohu) a k jiné skříni (bok k boku, zarovnání čel a boků). Hledá se
// rovnoběžná hrana do vzdálenosti `tol` zvlášť ve směru šířky a hloubky skříně; natočení se nemění.
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { allWalls } from '../wall/queries.ts';
import { itemOutline } from '../item/frame.ts';
import { boxOutline, cabinetBox, cabinetFrame, type CabinetFrame, type LocalBox } from './frame.ts';

/** Hrana, ke které se nábytek přichytí (líc stěny, hrana jiné skříně). */
export interface SnapEdge {
  readonly a: Vec2;
  readonly b: Vec2;
}

/** Úhel, do kterého je hrana rovnoběžná s osou skříně (sin 1°). */
const PARALLEL = Math.sin(Math.PI / 180);

const edgesOf = (ring: readonly Vec2[]): SnapEdge[] =>
  ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length] as Vec2 }));

/**
 * Hrany stěn, ostatních skříní a volných předmětů podlaží (prvky `exclude` se vynechají – ty se právě
 * pohybují). Předmět uložený ve skříni nebo na ploše se nepočítá (stojí na hostiteli, Z3 opravy).
 */
export function snapEdges(model: Model, storeyId: Id, exclude: ReadonlySet<Id> = new Set()): SnapEdge[] {
  const walls = allWalls(model).filter((w) => w.storeyId === storeyId && !exclude.has(w.id));
  const cabs = Object.values(model.cabinets ?? {}).filter(
    (c) =>
      c.storeyId === storeyId &&
      c.variant.kind === 'main' &&
      !exclude.has(c.id) &&
      (c.boards.length || c.corpus?.bay),
  );
  const items = Object.values(model.items ?? {}).filter(
    (it) => it.storeyId === storeyId && it.variant.kind === 'main' && !exclude.has(it.id) && !it.mount,
  );
  return [
    ...walls.map((w) => edgesOf(wallFootprint(model, w))),
    ...cabs.map((c) => edgesOf(boxOutline(cabinetFrame(model, c), cabinetBox(c)))),
    ...items
      .map((it) => itemOutline(model, it))
      .filter((r) => r.length)
      .map(edgesOf),
  ].flat();
}

interface Best {
  d: number;
}

/** Nejmenší posun čar `lines` na hodnotu `v` do `tol` (zapíše do `best`). */
function consider(best: Best, lines: readonly number[], v: number, tol: number) {
  for (const l of lines) {
    const d = v - l;
    if (Math.abs(d) <= tol && Math.abs(d) < Math.abs(best.d)) best.d = d;
  }
}

const overlaps = (lo: number, hi: number, a: number, b: number, tol: number) =>
  Math.max(a, b) >= lo - tol && Math.min(a, b) <= hi + tol;

/**
 * Posun (v půdorysu), který přichytí kvádr `k` skříně v soustavě `f` k hranám `edges`; nulový, když nic
 * není blíž než `tol`. Ve směru šířky se přichytí boky, ve směru hloubky čelo a záda.
 */
export function snapShift(f: CabinetFrame, k: LocalBox, edges: readonly SnapEdge[], tol: number): Vec2 {
  const loc = (p: Vec2) => ({ x: dot(sub(p, f.origin), f.ex), y: dot(sub(p, f.origin), f.ey) });
  const bx: Best = { d: Infinity };
  const by: Best = { d: Infinity };
  for (const e of edges) {
    const [a, b] = [loc(e.a), loc(e.b)];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1) continue;
    if (Math.abs(b.y - a.y) <= len * PARALLEL && overlaps(k.x, k.x + k.dx, a.x, b.x, tol))
      consider(by, [k.y, k.y + k.dy], (a.y + b.y) / 2, tol);
    else if (Math.abs(b.x - a.x) <= len * PARALLEL && overlaps(k.y, k.y + k.dy, a.y, b.y, tol))
      consider(bx, [k.x, k.x + k.dx], (a.x + b.x) / 2, tol);
  }
  const dx = Number.isFinite(bx.d) ? bx.d : 0;
  const dy = Number.isFinite(by.d) ? by.d : 0;
  return { x: f.ex.x * dx + f.ey.x * dy, y: f.ex.y * dx + f.ey.y * dy };
}

/** Posun přesouvaných skříní `ids` o `v` dorovnaný přichycením první z nich (ostatní jdou stejně). */
export function snapCabinetMove(
  model: Model,
  ids: readonly Id[],
  v: Vec2,
  tol: number,
  edges?: readonly SnapEdge[],
): Vec2 {
  const c = ids.map((id) => model.cabinets?.[id]).find((x) => x?.boards.length);
  if (!c) return v;
  const f0 = cabinetFrame(model, c);
  const f = { ...f0, origin: { x: f0.origin.x + v.x, y: f0.origin.y + v.y } };
  const s = snapShift(f, cabinetBox(c), edges ?? snapEdges(model, c.storeyId, new Set(ids)), tol);
  return { x: v.x + s.x, y: v.y + s.y };
}
