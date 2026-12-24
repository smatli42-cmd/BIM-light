// Projekt otevřený v jiné kartě (RD-26): tahle karta pracuje v samostatné kopii, aby si karty nepřepsaly práci.
// Pruh zmizí, až kopie dostane vlastní soubor.
import { projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';
import { saveFile } from './save.ts';

export function CopyBanner({ s }: { s: Session }) {
  useSession(s);
  const name = projectState(s).copyOf;
  if (!name) return null;
  return (
    <div class="safe-banner copy-banner" role="alert" data-testid="copy-banner">
      <span>
        Projekt <strong>{name}</strong> je otevřený v jiné kartě. Tady pracuješ v kopii, uložit ji jde jen do
        nového souboru.
      </span>
      <button data-testid="copy-banner-save" onClick={() => void saveFile(s)}>
        Uložit jako kopii…
      </button>
    </div>
  );
}
