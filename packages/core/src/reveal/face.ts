// Otvor, jak ho vidí povrch líce stěny (O1): světlost v líci po vrstvách zalomených do ostění a hloubka ostění
// k rámu. Povrchy místností (covering/) na ní končí a pokračují do ostění – stejná díra jako v pohledu a 3D.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import type { Wall } from '../wall/types.ts';
import { planPoint, sOfX } from '../window/place.ts';
import { openingReveal } from './build.ts';
import { depthSteps, ringAt } from './ring.ts';
import { NO_INSET, type Inset } from './stack.ts';

/** Kousek ostění mezi dvěma hloubkami: obrys blíž k líci a hlouběji (stejný počet bodů). */
export interface RevealStep {
  readonly near: readonly Vec2[];
  readonly far: readonly Vec2[];
  readonly vNear: number;
  readonly vFar: number;
}

export interface OpeningFace {
  /** Tvar okna nebo ostění jiné než obdélník s rovným ostěním. */
  readonly shaped: boolean;
  /** O kolik je díra v líci menší než stavební otvor. */
  readonly inset: Inset;
  /** Hloubka ostění od líce k rámu; prázdný otvor do poloviny stěny (mm). */
  readonly depth: number;
  /** Obrys díry v líci: x = délka po stěně, y = výška nad spodkem otvoru. */
  readonly outline: readonly Vec2[];
  /** Ostění od líce k rámu po zlomech (jen tvarovaný otvor). */
  readonly steps: readonly RevealStep[];
  /** Bod ostění v půdorysu. */
  readonly point: (x: number, v: number) => Vec2;
}

/** Otvor z líce `side` stěny; nika = null. */
export function openingFace(model: Model, o: Opening, wall: Wall, side: 'ref' | 'opp'): OpeningFace | null {
  const r = openingReveal(model, o, wall);
  if (!r) return null;
  const p = r.place;
  const inside = side === p.fill.openSide;
  const [near, far] = r.faces;
  const frame = o.fill ? p.frameDepth + (inside ? p.type.frame.depth : 0) : (near + far) / 2;
  const [v, limit] = inside ? [far, Math.min(far, frame)] : [near, Math.max(near, frame)];
  const face = r.layers.findIndex((_, i) =>
    inside ? r.range(i)[1] > far - 0.5 : r.range(i)[0] < near + 0.5,
  );
  const inset = r.stack.own[face] ?? NO_INSET;
  const pr = r.profile(inset);
  const cuts =
    r.shaped && Math.abs(v - limit) > 1e-3 ? depthSteps(pr, Math.min(v, limit), Math.max(v, limit)) : [];
  const steps = cuts.map(([a, b]): RevealStep => {
    const e = Math.min(1e-3, (b - a) / 4);
    const [lo, hi] = [ringAt(pr, a + e), ringAt(pr, b - e)];
    return inside ? { near: hi, far: lo, vNear: b, vFar: a } : { near: lo, far: hi, vNear: a, vFar: b };
  });
  return {
    shaped: r.shaped,
    inset,
    depth: Math.abs(v - limit),
    outline: ringAt(pr, v).map((q) => ({ x: sOfX(p, q.x), y: q.y })),
    steps: inside ? steps.reverse() : steps,
    point: (x, d) => planPoint(p, x, d),
  };
}
