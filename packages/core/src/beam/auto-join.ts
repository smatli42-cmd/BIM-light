// Automatické spoje při kreslení (K3, zadání koordinátora 2026-11-29; Revit: konec nosníku přichycený k jinému
// prvku se k němu připojí): když konec osy nového trámu leží na líci, na ose nebo uvnitř jiného trámu či desky,
// uloží se zakončení „k prvku“ (vztah, základ 24) – sloupek tažený od stropu ke spodní hraně vaznice je
// připojený k oběma, pásek ke sloupku i vaznici. Posun nebo změna výšky cíle konec protáhne (end-cut.ts).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { slabLevels } from '../slab/geometry.ts';
import { facePlanes } from './end-cut.ts';
import { beamAxis, squareBox } from './geometry.ts';
import type { Beam, BeamEndCut } from './types.ts';
import { dot3, sub3 } from './vec3.ts';

/** Dosah spoje (mm): konec do 3 mm od líce prvku se k němu připojí. */
export const JOIN_TOL = 3;

/** Jak hluboko je bod v prvku (≥ 0 uvnitř nebo na líci do tolerance; null = mimo). */
function beamDepth(model: Model, other: Beam, p: Vec3, tol: number): number | null {
  const planes = facePlanes(squareBox(model, other));
  const ds = planes.map((pl) => dot3(sub3(p, pl.p), pl.n));
  return ds.every((d) => d <= tol) ? Math.max(0, -Math.max(...ds)) : null;
}

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

function slabDepth(model: Model, id: Id, p: Vec3, tol: number): number | null {
  const el = model.elements[id];
  if (el?.category !== 'slab') return null;
  const lv = slabLevels(model, el);
  if (p.z > lv.top + tol || p.z < lv.bottom - tol) return null;
  const o = el.outline;
  const near = o.some((a, i) => segDist(p, a, o[(i + 1) % o.length] as Vec2) <= tol);
  if (!near && !pointInPolygon(p, o)) return null;
  return Math.max(0, Math.min(p.z - lv.bottom, lv.top - p.z));
}

/**
 * Prvek (trám, deska), na jehož líci nebo uvnitř leží bod; při více kandidátech ten, k jehož líci je bod
 * nejblíž, trám před deskou. Hlavní model, stejné podlaží není podmínkou (strop pod podkrovím).
 */
export function elementAtPoint(model: Model, p: Vec3, exclude: ReadonlySet<Id>, tol = JOIN_TOL): Id | null {
  let best: { id: Id; d: number; rank: number } | null = null;
  for (const el of Object.values(model.elements)) {
    if (exclude.has(el.id) || el.variant.kind !== 'main') continue;
    const d =
      el.category === 'beam'
        ? beamDepth(model, el, p, tol)
        : el.category === 'slab'
          ? slabDepth(model, el.id, p, tol)
          : null;
    if (d === null) continue;
    const rank = el.category === 'beam' ? 0 : 1;
    if (!best || rank < best.rank || (rank === best.rank && d < best.d)) best = { id: el.id, d, rank };
  }
  return best?.id ?? null;
}

/**
 * Zakončení konců trámu podle prvků, na kterých konce leží (chybí = konec volný). Prvek, ve kterém leží oba
 * konce (trám položený na jiný), se nepřipojuje.
 */
export function autoJoinCuts(model: Model, b: Beam): { startCut?: BeamEndCut; endCut?: BeamEndCut } {
  const ax = beamAxis(model, b);
  const ex = new Set([b.id]);
  const [s, e] = [elementAtPoint(model, ax.a, ex), elementAtPoint(model, ax.b, ex)];
  const same = s !== null && s === e;
  const cut = (id: Id | null): BeamEndCut | undefined =>
    id && !same ? { kind: 'element', elementId: id } : undefined;
  const [sc, ec] = [cut(s), cut(e)];
  return { ...(sc && { startCut: sc }), ...(ec && { endCut: ec }) };
}
