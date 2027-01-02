// Odpojený vikýř (docs/navrh-podkrovi-detaily.md 4): u vybraného dílu tlačítko, které vikýř zase složí. Proč to nejde,
// napíše příkaz. S přepínačem slozit-odchylky se nejdřív ukáže seznam odchylek k potvrzení.
import { maybeDormerPart, type ComposePlan } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { DeviationsDialog } from './DeviationsDialog.tsx';

export function ComposeDormer({ s }: { s: Session }) {
  const [asked, setAsked] = useState<{ id: string; plan: ComposePlan } | null>(null);
  const sel = s.selection;
  const ids = [...sel.walls, ...sel.roofs, ...sel.slabOpenings, ...sel.of('ceilingIds')];
  const id = ids.find((x) => maybeDormerPart(s.model, x));
  if (!id) return null;
  const run = (confirm: boolean) => {
    setAsked(null);
    s.run('dormer.compose', { elementId: id, confirm });
  };
  const compose = () => {
    if (!flag('slozit-odchylky')) return run(false);
    const q = s.editor.query('dormer.composePlan', { elementId: id });
    const plan = q.ok ? (q.data as ComposePlan) : null;
    if (plan?.state === 'confirm') setAsked({ id, plan });
    else run(true);
  };
  return (
    <Section
      title="Odpojený vikýř"
      testid="dormer-compose-section"
      info="Program najde čelo, bočnice, střechu a otvor, přečte z nich míry a udělá zase vikýř. Díl, který jsi změnil ručně, zůstane, jak je."
    >
      <div class="ib-buttons">
        <button data-testid="dormer-compose" onClick={compose}>
          Složit zpět na vikýř
        </button>
      </div>
      {asked?.id === id && (
        <DeviationsDialog plan={asked.plan} onClose={() => setAsked(null)} onCompose={() => run(true)} />
      )}
    </Section>
  );
}
