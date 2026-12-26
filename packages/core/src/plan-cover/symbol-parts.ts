// Díly vlastní půdorysné značky předmětu (připomínka uživatele 2026-12-26): značka zakrývá svým obrysem, výšku má
// v každém místě podle tělesa předmětu pod ní (sedák 450, opěradlo 850). Kde značka těleso přesahuje, platí výška
// nejbližšího dílu.
import { clipRect, polygonsArea, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ItemFrame } from '../item/frame.ts';
import { convexHull } from '../outline2d/union.ts';
import { overlap, partOf, without } from './areas.ts';
import { nearestPart, topParts } from './height.ts';
import type { CoverPart, PieceParts } from './types.ts';

/** Tvar značky pro její obrys; `closed` = obrys plochy, jinak jen čára. */
export interface SymbolOutline {
  readonly points: readonly Vec2[];
  readonly holes?: readonly (readonly Vec2[])[];
  readonly closed: boolean;
}

/** Plochy značky: uzavřené čáry a výplně, jinak obal všech bodů. */
export function symbolAreas(shapes: readonly SymbolOutline[]): PlanePolygon[] {
  const areas = shapes
    .filter((x) => x.closed && x.points.length > 2)
    .reduce<PlanePolygon[]>((a, x) => unionAll(a, [{ outer: x.points, holes: x.holes ?? [] }]), []);
  if (areas.length) return areas;
  const hull = convexHull(shapes.flatMap((x) => x.points));
  return hull.length > 2 ? [{ outer: hull, holes: [] }] : [];
}

/** Hrany dílů blíž u sebe než tolik se v mřížce okolí berou jako jedna (mm). */
const SAME = 2;
/** Víc čar mřížky v jednom směru se nedělá (tvarované čalounění má desítky dílů). */
const MANY = 16;
/** Menší zbytky mimo těleso jsou chyba zaokrouhlení (mm²). */
const CRUMB = 200;

/** Hranice mřížky v jedné ose: kraje dílů v soustavě předmětu. */
function gridLines(values: readonly number[]): number[] {
  const lines: number[] = [];
  for (const v of [...values].sort((a, b) => a - b))
    if (v - (lines.at(-1) ?? -Infinity) > SAME) lines.push(v);
  const step = Math.ceil(lines.length / MANY);
  return [-1e6, ...lines.filter((_, i) => i % step === 0 || i === lines.length - 1), 1e6];
}

/** Přesah značky přes těleso: políčka mezi hranami dílů, každé s výškou nejbližšího dílu. */
function outsideParts(area: readonly PlanePolygon[], body: readonly CoverPart[], f: ItemFrame): CoverPart[] {
  const local = body.flatMap((x) =>
    x.rings.flat().map((p) => {
      const [dx, dy] = [p.x - f.origin.x, p.y - f.origin.y];
      return { part: x, u: dx * f.ex.x + dy * f.ex.y, v: dx * f.ey.x + dy * f.ey.y };
    }),
  );
  const ends = (k: 'u' | 'v') =>
    gridLines(
      body.flatMap((x) => {
        const at = local.filter((q) => q.part === x).map((q) => q[k]);
        return at.length ? [Math.min(...at), Math.max(...at)] : [];
      }),
    );
  const at = (u: number, v: number): Vec2 => ({
    x: f.origin.x + f.ex.x * u + f.ey.x * v,
    y: f.origin.y + f.ex.y * u + f.ey.y * v,
  });
  const [us, vs] = [ends('u'), ends('v')];
  const between = (a: readonly number[], i: number) => [a[i] as number, a[i + 1] as number] as const;
  return us.slice(1).flatMap((_, i) => {
    const [u0, u1] = between(us, i);
    const strip = clipRect(area, [at(u0, -1e6), at(u1, -1e6), at(u1, 1e6), at(u0, 1e6)]);
    if (!strip.length) return [];
    return vs.slice(1).flatMap((_v, j) => {
      const [v0, v1] = between(vs, j);
      return clipRect(strip, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]).flatMap((cell) => {
        const n = nearestPart(body, middle(cell.outer));
        return n ? [partOf(cell, { top: n.h, ...(n.part.glass && { glass: true as const }) })] : [];
      });
    });
  });
}

const middle = (r: readonly Vec2[]): Vec2 => ({
  x: r.reduce((s, p) => s + p.x, 0) / r.length,
  y: r.reduce((s, p) => s + p.y, 0) / r.length,
});

/** Část dílu pod značkou; výšku a průhlednost má po dílu. */
const under = (area: readonly PlanePolygon[], x: CoverPart): CoverPart[] =>
  overlap(area, x).map((p) =>
    partOf(p, {
      top: x.top,
      ...(x.glass && { glass: x.glass }),
      ...(x.heightAt && { heightAt: x.heightAt }),
      ...(x.above && { above: (z: number) => x.above?.(z).flatMap((h) => overlap([p], partOf(h, x))) ?? [] }),
    }),
  );

/**
 * Díly značky s plochami `areas` (v půdorysu) nad tělesy `solids`. Bez těles má celá značka výšku `flat` (výška sedu,
 * jinak výška předmětu).
 */
export function symbolParts(
  areas: readonly PlanePolygon[],
  solids: readonly CoverPart[],
  f: ItemFrame,
  flat: number,
): PieceParts {
  const body = topParts(solids);
  if (!body.length) {
    const parts = areas.map((p) => partOf(p, { top: flat }));
    return { covers: parts, own: parts };
  }
  const rest = body.reduce<PlanePolygon[]>((a, x) => without(a, x), [...areas]);
  const outside = outsideParts(
    rest.filter((p) => polygonsArea([p]) > CRUMB),
    body,
    f,
  );
  return {
    covers: [...body.flatMap((x) => under(areas, x)), ...outside],
    own: [...body, ...outside],
  };
}
