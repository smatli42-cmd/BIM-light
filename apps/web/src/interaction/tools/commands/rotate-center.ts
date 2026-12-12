// Otočit a radiální Pole (pokyn uživatele 2026-12-12): body pro střed otáčení z jádra (rotateCenterSnap)
// s mezipamětí – při pohybu myši se nepočítají znovu – a úhel otočení po kroku z nastavení přichytávání.
import {
  angleOf,
  rotateCenterSnap,
  snapRotation,
  sub,
  type Model,
  type RotateCenterSnap,
  type SelectionIds,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';

let cache: { model: Model; sel: SelectionIds; data: RotateCenterSnap } | null = null;

export function rotateCenter(model: Model, sel: SelectionIds): RotateCenterSnap {
  if (!cache || cache.model !== model || cache.sel !== sel)
    cache = { model, sel, data: rotateCenterSnap(model, sel) };
  return cache.data;
}

const DEG = 180 / Math.PI;

/** Úhel ze středu `c` od výchozího bodu `r` k bodu `p`; po kroku, volný se Shiftem / Altem / vypnutým S. */
export function turnAngle(s: Session, c: Vec2, r: Vec2, p: Vec2, info: PointerInfo | null): number {
  const raw = (angleOf(sub(p, c)) - angleOf(sub(r, c))) * DEG;
  const deg = ((((raw + 180) % 360) + 360) % 360) - 180;
  const free = !!info?.shift || !!info?.alt || !s.screen.snap;
  return snapRotation(deg, s.screen.rotateStep, free);
}
