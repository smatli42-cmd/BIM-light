// Jeden řešič zámků na jednom místě (katalog kreslení, část 4.6; základ 7).
// Zatím kontroluje: zamčená kóta musí mít svou hodnotu, jinak se změna odmítne a řekne proč.
import { dimensionProblem, measureDimension } from '../dimension/measure.ts';
import { LOCK_TOLERANCE, type Dimension } from '../dimension/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

export interface LockViolation {
  readonly dimensionId: Id;
  readonly locked: number;
  readonly actual: number;
}

const tolerance = (d: Dimension) => (d.kind === 'angular' ? LOCK_TOLERANCE.angle : LOCK_TOLERANCE.length);

/** Zamčené kóty, které model porušuje. Platí i pro kóty ve skrytých skupinách (základ 28). */
export function lockViolations(model: Model): LockViolation[] {
  const out: LockViolation[] = [];
  for (const d of Object.values(model.dimensions)) {
    // Kóta, kterou nejde změřit (neplatný odkaz, revize 28-1), nic nezamyká – jinak by blokovala každý příkaz.
    if (!d.locked || dimensionProblem(model, d)) continue;
    const actual = measureDimension(model, d);
    if (!(Math.abs(actual - d.value) <= tolerance(d))) {
      out.push({ dimensionId: d.id, locked: d.value, actual });
    }
  }
  return out;
}

/** Zámky, které porušila až tato změna – dřív porušený zámek neblokuje ostatní příkazy (fronta 01-4). */
export function newLockViolations(before: Model, after: Model): LockViolation[] {
  const found = lockViolations(after);
  if (!found.length) return found;
  const old = new Set(lockViolations(before).map((v) => v.dimensionId));
  return found.filter((v) => !old.has(v.dimensionId));
}

/** Vysvětlení pro uživatele. */
export function describeViolation(v: LockViolation): string {
  const fmt = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 10) / 10) : '—');
  return `Změna se neprovedla: porušila by zamčenou kótu ${fmt(v.locked)} (vyšlo by ${fmt(v.actual)}). Kótu lze odemknout.`;
}
