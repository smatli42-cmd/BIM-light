// Zamčený společný sokl (nález N1-1): ručně upravená lišta zůstává, jak je (základ 16), takže se u spotřebiče
// bez soklu nepřeruší a pokos se po změně rohu nepřepočte. Místo tiché chyby to řekne hláška s opravou
// „zrušit zámek“ – lišta se pak spočítá znovu.
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { LegFinding } from '../cabinet/legs.ts';
import type { Model } from '../model/types.ts';
import { sameLine, sharedPlan } from './shared-place.ts';

/** Co na zamčené liště nesedí s dnešními kusy; null = sedí (jiná délka je vůle toho, kdo ji zamkl). */
function mismatch(b: Board, now: readonly Pick<Board, 'miter'>[]): string | null {
  if (now.length > 1) return 'se u spotřebiče bez soklu nepřeruší';
  const next = now[0]?.miter;
  const same = b.miter?.start === next?.start && b.miter?.end === next?.end;
  return same || !now.length ? null : 'nemá konec podle dnešního rohu (pokos)';
}

/** Nálezy zamčených lišt společného soklu `c`. */
export function lockedPlinthFindings(m: Model, c: Cabinet): LegFinding[] {
  const plan = c.shared?.kind === 'plinth' && c.boards.some((b) => b.locked) ? sharedPlan(m, c) : null;
  if (!plan) return [];
  return plan.boards.flatMap((b) => {
    if (!b.locked || !b.gen?.startsWith('shared:plinth')) return [];
    const text = mismatch(
      b,
      plan.gens.filter((g) => sameLine(b, g)),
    );
    if (!text) return [];
    return [
      {
        code: 'plinth-locked' as const,
        message: `Zamčená lišta ${c.mark} (${b.name}) ${text}`,
        fix: { command: 'cabinet.setBoard', params: { cabinetId: c.id, boardId: b.id, locked: false } },
      },
    ];
  });
}
