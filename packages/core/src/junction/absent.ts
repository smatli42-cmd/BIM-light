// Napojení ve výšce, kde jedna ze stěn už není (hlášení uživatele 2026-11-29, bod C): nad korunou nižší
// stěny se uzel spočítá bez ní. Zůstane-li konec sám, jde celou tloušťkou až na vzdálený (vnější) líc
// chybějící stěny – žádná šikmá plocha pokosu ve vzduchu (Revit / Archicad: štít nad nižší okapovou zdí).
// Stojí-li nad ní jiná stěna, končí u jejího líce; pokračovala-li chybějící stěna v přímce, končí v uzlu
// (docs/STAV-napojeni.md body 15 a 16).
import { dot, leftNormal, mul, sub, type PathEnd } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { bandKey } from '../wall/band-mark.ts';
import { getWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { Absence } from './absence.ts';
import { withBare } from './bare.ts';
import { solveCorner } from './corner.ts';
import { cornerStyleOf } from './corner-style.ts';
import { armKey, armOf, frameNear, reachOf, type Arm, type Frame, type FrameLayer } from './frame.ts';
import { halfPlane, type Cut } from './half-plane.ts';
import { isCollinear, solveMulti, solveStraight } from './multi.ts';
import { endNode, type ArmRef } from './nodes.ts';
import { endResult } from './solve.ts';
import { crossOrder, nearFace, stopAt } from './travel.ts';
import { sameCut, type EndJoin, type EndResult, type LayerEnd, type NodeResult } from './types.ts';

/** Zalomení, pod kterým stěna na chybějící navazuje (cos 45°): vzdálený líc by ležel daleko za uzlem. */
const ONWARD = Math.SQRT1_2;

const alone = (j: Arm, join: EndJoin, cut: Cut, reach: number): NodeResult => ({
  ends: new Map([[armKey(j.wall.id, j.end), { join, layers: sameCut([cut], reach, j.layers.length) }]]),
  gaps: new Map(),
});

/** Konec celou tloušťkou na vzdálený líc stěny `other`. */
const fullEnd = (j: Arm, other: Frame): NodeResult =>
  alone(j, 'corner', stopAt(j, other, crossOrder(j, other).far), reachOf([j, other]));

/**
 * Konec nad korunou zdi `gone`, jejíž vrstvy vně nosné jdou dál: vnější vrstvy se potkají jako pod korunou (`base`),
 * nosná a vnitřní dojdou k vnějšímu líci její nosné vrstvy.
 */
function cladEnd(j: Arm, gone: Arm, base: EndResult): NodeResult {
  const cores = (a: Arm) => a.layers.filter((l) => l.core).flatMap((l) => [l.lo, l.hi]);
  const [own, other] = [cores(j), cores(gone)];
  if (!own.length || !other.length) return fullEnd(j, gone);
  const stop = dot(j.out, gone.normal) > 0 ? Math.min(...other) : Math.max(...other);
  const outside = (l: FrameLayer) =>
    dot(gone.out, j.normal) > 0 ? l.hi <= Math.min(...own) + 1e-6 : l.lo >= Math.max(...own) - 1e-6;
  const inner = sameCut([stopAt(j, gone, stop)], reachOf([j, gone]), j.layers.length);
  const layers = j.layers.map((l, i) => (outside(l) ? base.layers[i] : inner[i]) as LayerEnd);
  return { ends: new Map([[armKey(j.wall.id, j.end), { join: 'corner', layers }]]), gaps: new Map() };
}

/** Konec u bližšího líce stěny, která nad chybějící stojí. */
const standingEnd = (j: Arm, other: Frame): NodeResult =>
  alone(j, 'corner', stopAt(j, other, nearFace(j, other)), reachOf([j, other]));

/** Kolmý konec v uzlu; při zalomení o kousek dál, aby dokryl vnější roh (tloušťka × tg půlky odchylky). */
function onwardEnd(j: Arm, gone: Arm): NodeResult {
  const n = dot(j.normal, gone.out);
  const past = Math.max(0, -n * j.lo, -n * j.hi) / (1 - dot(j.out, gone.out));
  const cut = halfPlane(sub(j.origin, mul(j.out, past)), leftNormal(j.out), j.out);
  return alone(j, 'straight', cut, reachOf([j]));
}

function withoutAbsent(model: Model, wallId: Id, end: PathEnd, absent: Absence): NodeResult | null {
  const { ids } = absent;
  const node = endNode(model, wallId, end);
  const arm = (r: ArmRef) => armOf(model, getWall(model, r.wallId), r.end);
  const above = absent.standing[end];
  const last = (j: Arm, gone: Frame) =>
    above ? standingEnd(j, frameNear(model, getWall(model, above), j.origin)) : fullEnd(j, gone);
  if (node.kind === 'tee') {
    if (!ids.has(node.hostId)) return null;
    const j = arm(node.arm);
    return last(j, frameNear(model, getWall(model, node.hostId), j.origin));
  }
  if (node.kind !== 'group' || !node.arms.some((a) => ids.has(a.wallId))) return null;
  const rest = node.arms.filter((a) => !ids.has(a.wallId)).map(arm);
  const [a, b] = rest;
  if (rest.length === 1 && a) {
    const gone = node.arms.filter((x) => ids.has(x.wallId)).map(arm);
    const onward = gone.find((g) => dot(a.out, g.out) < -ONWARD);
    if (onward) return onwardEnd(a, onward);
    const clad = gone.find((g) => absent.clad.has(g.wall.id));
    return clad && !above ? cladEnd(a, clad, endResult(model, wallId, end).end) : last(a, gone[0] as Arm);
  }
  if (rest.length > 2 || !a || !b) return solveMulti(rest);
  if (isCollinear(a, b)) return solveStraight(a, b);
  const conn = node.conns.find(
    (c) => [c.relating.wallId, c.related.wallId].sort().join() === [a.wall.id, b.wall.id].sort().join(),
  );
  return solveCorner(a, b, cornerStyleOf(conn, a, b));
}

const cache = new Map<string, { deps: readonly unknown[]; result: NodeResult | null }>();

/** Jako endResult, ale nad zdivem stěn `absent.bare` skončí nosná vrstva u jeho líce (bare.ts) a stěny, které chybí, v uzlu nejsou. */
export function endResultWithout(model: Model, wallId: Id, end: PathEnd, absent: Absence) {
  const r = withoutMissing(model, wallId, end, absent);
  return { ...r, end: withBare(model, wallId, end, absent, r.end) };
}

/** Jako endResult, ale stěny `absent` v uzlu nejsou (nad jejich korunou / pod spodkem). */
function withoutMissing(model: Model, wallId: Id, end: PathEnd, absent: Absence) {
  const base = endResult(model, wallId, end);
  if (!absent.ids.size) return base;
  const above = absent.standing[end];
  const others = [...absent.ids, ...(above ? [above] : [])].map(
    (id) => model.elements[id] as Wall | undefined,
  );
  const key = `${armKey(wallId, end)}#${absent.key}${bandKey(model.elements[wallId] as Wall, ...others)}`;
  const type = above ? model.wallTypes[(model.elements[above] as Wall).typeId] : undefined;
  const deps = [base.node, type, ...others];
  let hit = cache.get(key);
  if (!hit || hit.deps.length !== deps.length || !hit.deps.every((d, i) => d === deps[i])) {
    if (cache.size > 20000) cache.clear();
    hit = { deps, result: withoutAbsent(model, wallId, end, absent) };
    cache.set(key, hit);
  }
  const res = hit.result?.ends.get(armKey(wallId, end));
  return hit.result && res ? { end: res, node: hit.result } : base;
}
