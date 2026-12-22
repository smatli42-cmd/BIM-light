// Volba soklu zapuštěný / předsazený / na nožkách (připomínka uživatele – sokl 6 a 2026-12-12): v rozměrech korpusu,
// ve vlastnostech vybraného soklu (klik na sokl v editoru) i v úvodním formuláři nové skříně. Předsazený
// = přes celou šířku skříně, líc v líci naložených dvířek, jinak v líci korpusu (STAV-nabytek 83). Sokl stojí
// vždy čelem – natočení u něj ve vlastnostech dílce není (připomínka uživatele 2026-12-11 / 5).
import type { Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Seg } from '../stair/StairFields.tsx';

export const PLINTH_ITEMS = [
  ['recessed', 'Sokl zapuštěný'],
  ['flush', 'Předsazený'],
  ['legs', 'Na nožkách'],
] as const;

export function PlinthStyle({ s, c, testid }: { s: Session; c: Cabinet; testid: string }) {
  if ((c.corpus?.plinth ?? 0) <= 0) return null;
  return (
    <Seg
      testid={testid}
      value={c.corpus?.plinthStyle ?? 'recessed'}
      items={PLINTH_ITEMS}
      on={(v) => s.run('cabinet.setCorpus', { cabinetId: c.id, plinthStyle: v })}
    />
  );
}
