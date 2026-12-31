// Živá kóta nástroje Kóta od prvního kliku (pokyn uživatele 2026-12-31): z vybraného líce jde kóta ke kurzoru, nad
// druhým lícem přiskočí na skutečnou míru a líc, který kótovat nejde, je označený předem. Nic se neukládá.
import {
  dimensionPair,
  facePathOrNull,
  isOutlineRef,
  nearestOnPath,
  pointAt,
  tessellate,
  type DimRef,
  type FreeDimension,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { draftOf, placeDrafts, type Placed } from '../placing.ts';

export interface LiveDimension {
  /** Budoucí kóta mezi vybraným lícem a lícem pod kurzorem. */
  readonly pair: Placed | null;
  /** Kóta od vybraného líce ke kurzoru (druhý líc ještě není). */
  readonly free: FreeDimension | null;
  /** Líc pod kurzorem, který s vybraným kótovat nejde. */
  readonly barred: DimRef | null;
}

export const NO_LIVE: LiveDimension = { pair: null, free: null, barred: null };

/** Co by udělal další klik; `target` = líc pod kurzorem, který v řadě ještě není. */
export function liveDimension(s: Session, prev: DimRef, target: DimRef | null, world: Vec2): LiveDimension {
  const pair = target && dimensionPair(s.model, prev, target, world);
  if (!pair) return { pair: null, free: { kind: 'linear', from: prev, to: world }, barred: target };
  const draft = draftOf({ kind: 'linear', ownerRef: 1, ...pair }, 0, s.storeyId);
  return { pair: placeDrafts(s, [draft], world, true), free: null, barred: null };
}

/** Líc jako lomená čára; roh a neplatný odkaz čáru nemají. */
export function faceLine(s: Session, ref: DimRef): Vec2[][] {
  const path = isOutlineRef(ref) && ref.vertex !== undefined ? null : facePathOrNull(s.model, ref);
  return path ? [tessellate(path)] : [];
}

/** Místo kliknutí na líci (tečka, která potvrdí platný klik); u rohu roh sám. */
export function spotOn(s: Session, ref: DimRef, world: Vec2): Vec2 {
  const path = facePathOrNull(s.model, ref);
  if (!path) return world;
  return isOutlineRef(ref) && ref.vertex !== undefined
    ? pointAt(path, 0.5)
    : nearestOnPath(path, world).point;
}
