// Přepínač „Skryté hrany“ v liště okna Nastavení zobrazení (style/items/hidden-edges.ts, přepínač
// ?flags=skryte-hrany): kreslit čárkovaně / nekreslit hrany zakryté bližším tělesem v pohledech, řezech
// a pohledech editoru skříně – ve všech stylech najednou (příkaz display.setHiddenEdges, jeden krok Zpět;
// totéž pošle AI). Po stylech nebo místně v pohledu jde volba nastavit příkazem, nebo položkami v tabulce.
import { allStylesHiddenEdges, HIDDEN_EDGE_NAMES, type HiddenEdgeMode } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

const MODES: readonly HiddenEdgeMode[] = ['dashed', 'off'];

export function HiddenEdgesSwitch({ s }: { s: Session }) {
  const state = allStylesHiddenEdges(s.model.display);
  return (
    <div
      class="seg ds-hidden-edges"
      role="group"
      aria-label="Skryté hrany"
      data-testid="ds-hidden-edges"
      data-state={state}
      title={
        'Hrany zakryté bližším dílcem nebo tělesem (police za dvířky, dílce za lamelami, schodiště za ' +
        'rovinou řezu) v pohledech, řezech a v editoru skříně – ve všech stylech.' +
        (state === 'mixed' ? ' Teď různě: styly nebo položky jsou upravené jednotlivě.' : '')
      }
    >
      <span class="muted">Skryté hrany:</span>
      {MODES.map((m) => (
        <button
          key={m}
          data-testid={`ds-hidden-edges-${m}`}
          aria-pressed={state === m}
          class={state === m ? 'active' : ''}
          onClick={() => s.run('display.setHiddenEdges', { allStyles: true, mode: m })}
        >
          {HIDDEN_EDGE_NAMES[m]}
        </button>
      ))}
    </div>
  );
}
