// Posun 2D kresby na papíře o zadaný rozměr (V3b, připomínka uživatele 2026-12-13 „posun o zadaný rozměr“):
// tlačítka ↑ ↓ ← → v info boxu posunou o hodnotu z pole (pamatuje se – opakovaný posun dá stejný výsledek),
// šipky na klávesnici v editoru razítka o malý krok, se Shiftem o hodnotu z pole. Jeden příkaz selection.move.
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

/** Malý krok šipek na klávesnici (mm papíru). */
export const NUDGE_SMALL = 0.5;

let step = 5;
/** Hodnota pole „o kolik“ (mm papíru), společná pro všechny výběry. */
export const nudgeStep = (): number => step;
export const setNudgeStep = (v: number): void => {
  if (Number.isFinite(v) && v > 0) step = v;
};

export type NudgeDir = 'up' | 'down' | 'left' | 'right';
const DIRS: Record<NudgeDir, Vec2> = {
  up: { x: 0, y: 1 },
  down: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const ARROWS: Readonly<Record<string, NudgeDir>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};
/** Směr šipky na klávesnici (null = jiná klávesa). */
export const arrowDir = (key: string): NudgeDir | null => ARROWS[key] ?? null;

/**
 * Shift+Z zamkne / odemkne vybranou kresbu (připomínka uživatele 2026-12-13, Revit Pin): zamčenou kótu ani tah
 * neposune. Všechny zamčené → odemkne, jinak zamkne. True = klávesa zpracovaná.
 */
export function lockKey(s: Session, draftIds: readonly string[], key: string, shift: boolean, ctrl: boolean) {
  if (!draftIds.length || !shift || ctrl || key.toLowerCase() !== 'z') return false;
  const locked = !draftIds.every((id) => s.model.drafts[id]?.locked);
  s.run('draft.update', { draftIds: [...draftIds], locked });
  return true;
}

/** Posune položky 2D kresby o `by` mm ve směru `dir` (jeden krok Zpět). */
export function nudgeDrafts(s: Session, draftIds: readonly string[], dir: NudgeDir, by: number) {
  if (!draftIds.length) return;
  const d = DIRS[dir];
  s.run('selection.move', { draftIds: [...draftIds], vector: { x: d.x * by, y: d.y * by } });
}
