// Lišta nad záložkou Materiály v Editoru typů, otevřenou přes „…“ u výběru materiálu: Použít / Zpět bez změny
// (rozhodnutí uživatele 2026-12-08).
import type { Material } from '@bim-light/core';
import { cancelMaterialPick, confirmMaterialPick, materialPickOf } from '../../session/material-pick.ts';
import type { Session } from '../../session/session.ts';

/** Zapíše vybraný materiál tam, odkud se přišlo. */
export function PickBar({ s, m }: { s: Session; m: Material | undefined }) {
  const pick = materialPickOf(s);
  if (!pick) return null;
  return (
    <div class="mat-pick-bar" data-testid="mat-pick-bar">
      <span>Výběr: {pick.label}</span>
      <button
        class="primary"
        data-testid="mat-pick-use"
        disabled={!m}
        onClick={() => m && confirmMaterialPick(s, m.id)}
      >
        {m ? `Použít „${m.name}“` : 'Vyberte materiál'}
      </button>
      <button data-testid="mat-pick-cancel" onClick={() => cancelMaterialPick(s)}>
        Zpět bez změny
      </button>
    </div>
  );
}
