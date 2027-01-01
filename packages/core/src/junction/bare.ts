// Roh nad zdivem stěny, ze které výš pokračuje jen izolace nebo obklad (čelo vikýře s pozednicí na zdivu; nález
// z praxe 1. 1. 2027): vrstvy se v rohu potkají stejně jako pod ním, jen nosná vrstva druhé stěny skončí u vnitřního
// líce chybějícího zdiva – nemá o co se opřít a je tam pozednice nebo věnec.
import type { PathEnd } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { getWall } from '../wall/queries.ts';
import type { Absence } from './absence.ts';
import { armOf, type Arm } from './frame.ts';
import { isCollinear } from './multi.ts';
import { endNode } from './nodes.ts';
import { crossOrder, stopAt } from './travel.ts';
import type { EndResult } from './types.ts';

/** Konec stěny a druhá stěna prostého rohu dvou stěn (ne v přímce); jinak null. */
export function cornerArms(model: Model, wallId: Id, end: PathEnd): { own: Arm; other: Arm } | null {
  const node = endNode(model, wallId, end);
  if (node.kind !== 'group' || node.arms.length !== 2) return null;
  const ref = node.arms.find((a) => a.wallId !== wallId);
  if (!ref) return null;
  const [own, other] = [
    armOf(model, getWall(model, wallId), end),
    armOf(model, getWall(model, ref.wallId), ref.end),
  ];
  return isCollinear(own, other) ? null : { own, other };
}

// Výsledek rohu platí pro tytéž stěny a typy (solve.ts), upravený konec proto stačí držet u něj.
const cache = new WeakMap<EndResult, EndResult>();

/** Konec v rohu se stěnou, která má ve zkoumané výšce jen vytažené vrstvy bez zdiva. */
export function withBare(model: Model, wallId: Id, end: PathEnd, absent: Absence, res: EndResult): EndResult {
  const arms = absent.bare.size ? cornerArms(model, wallId, end) : null;
  if (!arms || !absent.bare.has(arms.other.wall.id)) return res;
  const hit = cache.get(res);
  if (hit) return hit;
  const { own, other } = arms;
  const core = crossOrder(own, other).order.find((c) => c.layer.core);
  const stop = core && stopAt(own, other, core.near);
  const layers = res.layers.map((l, i) =>
    stop && own.layers[i]?.core ? { ...l, variants: l.variants.map((v) => [...v, stop]) } : l,
  );
  const out = { ...res, layers };
  cache.set(res, out);
  return out;
}
