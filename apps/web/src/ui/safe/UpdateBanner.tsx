// Společná lišta, když se část programu nestáhla (nález ZN2812-1): po vydání nové verze stačí uložit a načíst
// stránku znovu. Sama se nikdy nenačte.
import { useEffect, useState } from 'preact/hooks';
import { partBar, watchPartBar } from '../../platform/program-part.ts';
import type { Session } from '../../session/session.ts';
import { saveFile } from '../project/actions.ts';
import { reloadProgram } from '../project/reload.ts';

const TEXT = {
  version:
    'Vyšla nová verze programu a tahle stránka je ještě stará, část programu se proto nestáhla. Načti ji znovu, otevřený projekt zůstane.',
  broken: 'Část programu se nestáhla. Načti stránku znovu, otevřený projekt zůstane.',
};

export function UpdateBanner({ s }: { s: Session }) {
  const [kind, setKind] = useState(partBar);
  useEffect(() => watchPartBar(() => setKind(partBar())), []);
  if (!kind) return null;
  return (
    <div class="safe-banner recovery-banner" role="alert" data-testid="update-banner" data-kind={kind}>
      <span>{TEXT[kind]}</span>
      <button data-testid="update-save" onClick={() => void saveFile(s)}>
        Uložit
      </button>
      <button data-testid="update-reload" onClick={() => void reloadProgram(s)}>
        Načíst znovu
      </button>
    </div>
  );
}
