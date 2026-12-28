// Hranice Zpět otevřeného okna (fronta K4-1, za přepínačem `rozhrani-drobnosti`): Ctrl+Z v okně nastavení vrací jen
// změny udělané od jeho otevření, starší úpravy výkresu nechá (v Revitu ani Archicadu Zpět z okna do výkresu
// nesahá). Po zavření jde Zpět zase vším. Editor typů, Priority a Editor 2D ji mají už dřív.
import { useEffect, useRef } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { openUndoScope } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';

export function useUndoScope(s: Session, key: string, open: boolean) {
  // Každé otevření má vlastní značku; zavřené okno svou hranici ukončí, i když se hned otevře znovu.
  const now = useRef<{ live: boolean } | null>(null);
  if (!open && now.current) {
    now.current.live = false;
    now.current = null;
  }
  if (open && !now.current && flag('rozhrani-drobnosti')) {
    const own = { live: true };
    now.current = own;
    openUndoScope(s, key, () => own.live);
  }
  // Okno odebrané bez zavření (jiný projekt, pád rozhraní) hranici nedrží.
  useEffect(
    () => () => {
      if (now.current) now.current.live = false;
    },
    [],
  );
}
