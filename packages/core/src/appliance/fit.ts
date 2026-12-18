// Vložení spotřebiče klikem do skříňky (připomínka uživatele 2026-12-14, STAV-nabytek-spotrebice P2):
// přihrádka se vybere sama – nejnižší volná, do které se spotřebič vejde; žádná nesedí = nejbližší volná
// k bodu kliknutí (hláška niky); žádná volná = null (spotřebič se postaví volně s hláškou).
import { cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { laidSpaces } from '../cabinet/spaces.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ItemType } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { hostPath, hostSlot, nicheMiss } from './host.ts';
import { slotOf } from '../item/mount-types.ts';

export interface SpacePick {
  readonly path: readonly number[];
  /** Spotřebič se do niky přihrádky vejde. */
  readonly fits: boolean;
}

/** Přihrádky skříně, ve kterých není jiný spotřebič (kromě kusu `except`). */
export function freeSpaces(m: Model, cabinetId: Id, except?: Id) {
  const c = m.cabinets?.[cabinetId];
  if (!c) return [];
  const taken = new Set(
    Object.values(m.items ?? {})
      .map((it) => (it.id === except ? undefined : slotOf(it)))
      .map((h) => (h?.cabinetId === cabinetId ? hostPath(m, h)?.join() : undefined)),
  );
  return laidSpaces(c).spaces.filter((s) => !taken.has(s.path.join()));
}

/** Přihrádka pro spotřebič typu `t` ve skříni; `at` = bod kliknutí (pro nejbližší). null = žádná volná. */
export function pickSpace(m: Model, t: ItemType, cabinetId: Id, at?: Vec2, except?: Id): SpacePick | null {
  const c = m.cabinets?.[cabinetId];
  const n = t.appliance?.niche;
  if (!c || !n) return null;
  const f = cabinetFrame(m, c);
  const rated = freeSpaces(m, cabinetId, except).map((s) => {
    const slot = hostSlot(m, { cabinetId, path: s.path });
    const mid = toPlan(f, (s.rect.x0 + s.rect.x1) / 2, 0);
    return { s, fits: !!slot && !nicheMiss(n, slot), far: at ? dist(at, mid) : 0 };
  });
  const low = (a: (typeof rated)[number], b: (typeof rated)[number]) =>
    a.s.rect.z0 - b.s.rect.z0 || a.s.rect.x0 - b.s.rect.x0;
  const fit = rated.filter((r) => r.fits).sort(low)[0];
  const near = [...rated].sort((a, b) => a.far - b.far || low(a, b))[0];
  const best = fit ?? near;
  return best ? { path: best.s.path, fits: best.fits } : null;
}
