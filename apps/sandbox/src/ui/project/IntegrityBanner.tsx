// Kontrola modelu při otevření projektu (revize 02-1; vzor Revit Audit): soubor s porušenou celistvostí se
// otevře a pruh nahoře řekne, co je poškozené. Nic se nemaže ani neopravuje; pruh zůstane, dokud ho uživatel
// nezavře. Stejný seznam dává dotaz model.integrity (AI) a Kontrola › Zkontrolovat celý model v info boxu.
import { useState } from 'preact/hooks';
import { projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';

const SHOWN = 5;

export function IntegrityBanner({ s }: { s: Session }) {
  const [closed, setClosed] = useState(false);
  const [all, setAll] = useState(false);
  const errors = (projectState(s).loadIssues ?? []).filter((i) => i.severity === 'error');
  if (closed || !errors.length) return null;
  const shown = all ? errors : errors.slice(0, SHOWN);
  return (
    <div class="safe-banner integrity-banner" role="alert" data-testid="integrity-banner">
      <span>
        <strong>Kontrola modelu: v souboru je {errors.length} porušení.</strong> Projekt je otevřený a nic se
        nesmazalo ani nezměnilo; poškozené prvky se nemusí kreslit správně. Seznam je kdykoli v info boxu
        nástroje Výběr › Kontrola › Zkontrolovat celý model.
        <ul data-testid="integrity-banner-list">
          {shown.map((i, k) => (
            <li key={k}>{i.message}</li>
          ))}
        </ul>
      </span>
      {errors.length > SHOWN && !all && (
        <button data-testid="integrity-banner-all" onClick={() => setAll(true)}>
          Zobrazit všech {errors.length}
        </button>
      )}
      <button data-testid="integrity-banner-close" onClick={() => setClosed(true)}>
        Zavřít
      </button>
    </div>
  );
}
