// Hláška bezpečného režimu (základ 35b): proč běží, Obnovit výchozí rozhraní, Pokračovat a záchranné stažení.
import { useState } from 'preact/hooks';
import { leaveSafeMode, safeReason } from '../../platform/safe-start.ts';
import type { Session } from '../../session/session.ts';
import { downloadProject, resetUi } from './rescue.ts';

const WHY = {
  adresa: 'Bezpečný režim (adresa ?bezpecne): aplikace běží bez uloženého nastavení rozhraní.',
  pady: 'Předchozí start aplikace dvakrát po sobě nedoběhl, proto běží v bezpečném režimu bez uloženého nastavení rozhraní.',
};

export function SafeModeBanner({ s, skipped }: { s: Session; skipped: string[] }) {
  const [reason, setReason] = useState(safeReason());
  if (!reason) return null;
  return (
    <div class="safe-banner" role="alert" data-testid="safe-banner" data-reason={reason}>
      <span>
        {WHY[reason]}
        {skipped.length > 0 && ` Neotevřelo se: ${skipped.join(', ')}.`}
      </span>
      <button
        data-testid="safe-reset"
        title="Smaže uložené nastavení rozhraní (panely, motiv, okna); projekty zůstanou"
        onClick={() => (leaveSafeMode(), resetUi(s), setReason(null))}
      >
        Obnovit výchozí rozhraní
      </button>
      <button
        data-testid="safe-continue"
        title="Zavře hlášku; uložené nastavení rozhraní zůstane netknuté"
        onClick={() => setReason(null)}
      >
        Pokračovat
      </button>
      <button data-testid="safe-download" onClick={() => downloadProject(s)}>
        Stáhnout projekt (záchrana)
      </button>
    </div>
  );
}
