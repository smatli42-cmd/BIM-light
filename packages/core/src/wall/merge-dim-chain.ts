// Sloučení dvou stěn – spojení úseků kót přes zaniklé čelo v uzlu (revize 09-2 zbytek). Úsek, kterému čelo
// v uzlu zaniklo, je „volný“ (zbyl mu jeden odkaz). Dva volné úseky téže řady z opačných stran uzlu se spojí
// v jednu kótu mezi zbylými hranami (Revit: řetězová kóta po smazání reference spojí sousední úseky);
// volný úsek bez protějšku zaniká.
import type { DimensionLine } from '../dimension/align.ts';
import { facePath, measureDimension } from '../dimension/measure.ts';
import type { Dimension, DimRef, LinearDimension } from '../dimension/types.ts';
import { cross, dot, pointAt, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

/** Volný úsek: kóta `d`, odkaz, který jí zbyl, je-li to její vlastní (hýbaná) strana, a původní čára. */
export interface Loose {
  readonly d: LinearDimension;
  readonly keep: DimRef;
  readonly owner: boolean;
  readonly line: DimensionLine | null;
}

export interface Joined {
  /** Spojené kóty (nesou id prvního úseku); ostatní volné úseky zanikají. */
  readonly dims: Dimension[];
  /** Skupiny zarovnání, které splynuly: skupina druhého úseku → skupina prvního. */
  readonly groups: Map<Id, Id>;
}

/**
 * Na které straně uzlu leží zbylá hrana úseku (čte se v modelu po sloučení – vzdálené čelo druhé stěny je
 * tam čelem sloučené stěny). Měří se po směru odvozeném z kanonické normály čáry: ten mají rovnoběžné kóty
 * stejný, i když jsou jejich čáry vedené proti sobě.
 */
function sideOf(m: Model, l: Loose, node: Vec2): number {
  if (!l.line) return 0;
  const along = { x: l.line.normal.y, y: -l.line.normal.x };
  return Math.sign(dot(sub(pointAt(facePath(m, l.keep), 0.5), node), along));
}

/** Stejná řada: stejná skupina zarovnání, nebo kótovací čáry v jedné přímce. */
function sameRow(x: Loose, y: Loose): boolean {
  if (!x.line || !y.line || Math.abs(cross(x.line.dir, y.line.dir)) > 0.02) return false;
  if (x.d.storeyId !== y.d.storeyId) return false;
  if (x.d.alignGroupId && x.d.alignGroupId === y.d.alignGroupId) return true;
  return Math.abs(x.line.c - y.line.c) < 1;
}

/** Jedna kóta místo dvou úseků: mezi zbylými hranami; zamčená jen když byly zamčené oba (součet). */
function join(m: Model, x: Loose, y: Loose): LinearDimension {
  const { textShift: _shift, ...base } = x.d;
  const d: LinearDimension = {
    ...base,
    refs: [x.keep, y.keep],
    ownerRef: x.owner ? 0 : 1,
    textOverride: null,
    alignGroupId: x.d.alignGroupId ?? y.d.alignGroupId,
    locked: x.d.locked && y.d.locked,
  };
  return d.locked ? { ...d, value: measureDimension(m, d) } : d;
}

/** Spojí volné úseky po dvojicích (stejná řada, opačné strany uzlu `node`); kóty po oblouku se nespojují. */
export function joinLoose(m: Model, loose: readonly Loose[], node: Vec2): Joined {
  const sides = new Map(loose.map((l) => [l.d.id, l.d.arc ? 0 : sideOf(m, l, node)]));
  const used = new Set<Id>();
  const dims: Dimension[] = [];
  const groups = new Map<Id, Id>();
  for (const x of loose) {
    const side = sides.get(x.d.id);
    if (used.has(x.d.id) || !side) continue;
    const y = loose.find((o) => o !== x && !used.has(o.d.id) && sides.get(o.d.id) === -side && sameRow(x, o));
    if (!y) continue;
    used.add(x.d.id).add(y.d.id);
    dims.push(join(m, x, y));
    const [gx, gy] = [x.d.alignGroupId, y.d.alignGroupId];
    if (gx && gy && gx !== gy) groups.set(gy, gx);
  }
  return { dims, groups };
}
