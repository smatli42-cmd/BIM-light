// Hlášky soklu na nožkách v editoru skříně (navrh-nozky 3.5): „nožka před soklem“ má tlačítko Opravit.
import { WarnText } from '../cabinet-menu/warn-text.tsx';
import { plinthFindings, type Cabinet } from '@bim-light/core';
import '../../styles/cabinet-e4.css';
import type { Session } from '../../session/session.ts';

export function PlinthWarnings({ s, c }: { s: Session; c: Cabinet }) {
  const bad = plinthFindings(s.model, c);
  if (!bad.length) return null;
  return (
    <div class="cab-warn" data-testid="plinth-warnings" role="status">
      {bad.map((x) => (
        <p key={x.code}>
          ⚠ <WarnText s={s} c={c} text={x.message} />{' '}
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
