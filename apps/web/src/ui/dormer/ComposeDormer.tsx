// Odpojený vikýř (docs/navrh-podkrovi-detaily.md 4): u vybraného dílu tlačítko, které vikýř zase složí. Proč to nejde,
// napíše příkaz.
import { maybeDormerPart } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';

export function ComposeDormer({ s }: { s: Session }) {
  const sel = s.selection;
  const ids = [...sel.walls, ...sel.roofs, ...sel.slabOpenings, ...sel.of('ceilingIds')];
  const id = flag('slozit-vikyr') ? ids.find((x) => maybeDormerPart(s.model, x)) : undefined;
  if (!id) return null;
  return (
    <Section
      title="Odpojený vikýř"
      testid="dormer-compose-section"
      info="Program najde čelo, bočnice, střechu a otvor, přečte z nich míry a udělá zase vikýř. Díl, který jsi změnil ručně, zůstane, jak je."
    >
      <div class="ib-buttons">
        <button data-testid="dormer-compose" onClick={() => s.run('dormer.compose', { elementId: id })}>
          Složit zpět na vikýř
        </button>
      </div>
    </Section>
  );
}
