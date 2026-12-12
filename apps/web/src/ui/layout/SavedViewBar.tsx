// Pruh pod hlavičkou okna s uloženým pohledem (návrh ovládání pohledů, body 4–5; přepínač pohledy-ovladani):
// řekne, který uložený pohled okno ukazuje a že úpravy zobrazení jdou do něj, a vrátí do pracovního okna podlaží.
import type { View } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openStorey } from '../../session/sets.ts';
import { activate } from '../../session/windows.ts';

export function SavedViewBar({ s, v, index }: { s: Session; v: View; index: number }) {
  const storey = s.model.storeys[v.storeyId]?.name ?? '';
  const back = () => {
    activate(s, index);
    openStorey(s, v.storeyId);
  };
  return (
    <div class="saved-view-bar" data-testid="saved-view-bar" onMouseDown={() => activate(s, index)}>
      <span class="saved-view-bar-text">
        Uložený pohled <b>{v.name}</b> · styl {s.model.display.styles[v.styleId]?.name} · úpravy zobrazení se
        ukládají do tohoto pohledu
      </span>
      <button
        data-testid="back-to-working"
        title="Pracovní okno podlaží se zvolenou sadou (Studie, Projekt…); uložený pohled zůstane, jak je"
        onClick={back}
      >
        ← Pracovní okno {storey}
      </button>
    </div>
  );
}
