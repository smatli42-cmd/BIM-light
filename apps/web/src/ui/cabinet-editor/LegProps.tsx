// Vlastnosti vybrané nožky a hlášky soklu v editoru skříně (navrh-nozky 3.7, 3.5): nožky mají jedno nastavení
// pro celou skříň – stejná pole jako skupina Sokl; hláška „nožka před soklem“ má tlačítko Opravit.
import { cabinetLegs, legRange, plinthFindings, type Cabinet } from '@bim-light/core';
import '../../styles/cabinet-e4.css';
import type { Session } from '../../session/session.ts';
import { LegFields } from '../cabinet-panel/LegFields.tsx';

export function LegProps({ s, c }: { s: Session; c: Cabinet }) {
  const l = cabinetLegs(c);
  if (!l) return null;
  return (
    <div data-testid="leg-props">
      <h3>Nožka {legRange(l)}</h3>
      <p class="hint">Odsazení platí souměrně pro všechny nožky ({l.points.length}).</p>
      <LegFields s={s} c={c} open />
    </div>
  );
}

export function PlinthWarnings({ s, c }: { s: Session; c: Cabinet }) {
  const bad = plinthFindings(s.model, c);
  if (!bad.length) return null;
  return (
    <div class="cab-warn" data-testid="plinth-warnings" role="status">
      {bad.map((x) => (
        <p key={x.code}>
          ⚠ {x.message}{' '}
          {x.fix && (
            <button
              type="button"
              class="link"
              data-testid={`plinth-fix-${x.code}`}
              onClick={() => x.fix && s.run(x.fix.command, x.fix.params)}
            >
              Opravit
            </button>
          )}
        </p>
      ))}
    </div>
  );
}
