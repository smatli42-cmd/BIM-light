// Volby vršku stěny pro seznam „Vršek“ (připomínka uživatele 2026-11-29; Revit Top Constraint, Archicad
// „Vršek připojen k“): Nepřipojeno (pevná výška), skutečná podlaží projektu nad spodkem stěny (uloženo jako
// podlaží + N), K desce, Ke střeše. Totéž vidí info box, panel nástroje Stěna i AI (dotaz wall.topChoices).
import type { Id } from '../ids/index.ts';
import type { HeightBinding } from '../model/height.ts';
import { storeyLevel, storeyStack } from '../model/storeys.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { roofAboveWall } from '../wall-roof/attach.ts';
import { slabAboveWall } from './attach.ts';

export type WallTopChoice =
  | { readonly kind: 'height'; readonly label: string }
  /** Úroveň podlaží `storeyId` = podlaží + N od spodního (null = horní úroveň nejvyššího podlaží). */
  | {
      readonly kind: 'storey';
      readonly storeys: number;
      readonly storeyId: Id | null;
      readonly label: string;
    }
  /** Deska nad stěnou (null = nová stěna, najde se po nakreslení). */
  | { readonly kind: 'slab'; readonly slabId: Id | null; readonly label: string }
  /** Střecha nad stěnou (Revit Attach Top: z více střech ta nad větší částí stěny, pak nižší). */
  | { readonly kind: 'roof'; readonly roofId: Id | null; readonly label: string };

export const TOP_HEIGHT_LABEL = 'Nepřipojeno (pevná výška)';

/** Úrovně podlaží nad spodkem `h` (a vždy aktuální vazba, i kdyby byla pod ním). */
export function storeyTopChoices(
  model: Model,
  h: Pick<HeightBinding, 'baseStoreyId' | 'baseOffset' | 'top'>,
) {
  const { stack, index } = storeyStack(model, h.baseStoreyId);
  const bottom = (model.storeys[h.baseStoreyId]?.elevation ?? 0) + h.baseOffset;
  const out: WallTopChoice[] = [];
  for (let n = 0; index + n <= stack.length; n++) {
    const level = storeyLevel(model, h.baseStoreyId, n);
    const current = h.top.kind === 'storey' && h.top.storeys === n;
    if (level === null || (level <= bottom + 1 && !current)) continue;
    const target = stack[index + n];
    const last = stack[stack.length - 1];
    const label = target ? target.name : `Nad ${last?.name ?? ''} (horní úroveň)`;
    out.push({ kind: 'storey', storeys: n, storeyId: target?.id ?? null, label });
  }
  return out;
}

/**
 * Volby vršku: pro vybrané stěny (`walls`) K desce / Ke střeše jen když nad některou deska / střecha je
 * (nebo je vršek už připojený); pro novou stěnu (bez `walls`) vždy – připojí se po nakreslení, když je k čemu.
 */
export function wallTopChoices(
  model: Model,
  h: Pick<HeightBinding, 'baseStoreyId' | 'baseOffset' | 'top'>,
  walls?: readonly Wall[],
): WallTopChoice[] {
  const out: WallTopChoice[] = [{ kind: 'height', label: TOP_HEIGHT_LABEL }, ...storeyTopChoices(model, h)];
  const slab = walls
    ? (walls
        .map((w) => (w.height.top.kind === 'slab' ? w.height.top.slabId : slabAboveWall(model, w)?.id))
        .find(Boolean) ?? null)
    : null;
  if (!walls || slab) out.push({ kind: 'slab', slabId: slab, label: 'K desce' });
  const roof = walls
    ? (walls.map((w) => w.roofAttach?.roofId ?? roofAboveWall(model, w)?.id).find(Boolean) ?? null)
    : null;
  if (!walls || roof) out.push({ kind: 'roof', roofId: roof, label: 'Ke střeše' });
  return out;
}
