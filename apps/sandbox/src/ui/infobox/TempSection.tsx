// Info box › Zobrazení v okně (Revit „Dočasně skrýt / izolovat“ v liště pohledu, Archicad „Skrýt vybrané“):
// skrýt výběr, izolovat výběr, zobrazit vše – v okně, ve kterém se pracuje (3D, řez, půdorys).
import type { Session } from '../../session/session.ts';
import {
  activeViewId,
  hideSelection,
  isolateSelection,
  resetTemporary,
  selectedElements,
  temporaryLabel,
  temporaryOf,
} from '../../session/temporary.ts';
import { is3DFocused } from '../../view3d/state.ts';

export function TempSection({ s }: { s: Session }) {
  const viewId = activeViewId(s);
  const temp = temporaryOf(s, viewId);
  const any = selectedElements(s).length > 0;
  if (!any && !temp) return null;
  return (
    <section data-testid="temp-section">
      <h2>Zobrazení v okně{is3DFocused(s) ? ' (3D)' : ''}</h2>
      {temp && <p class="hint">{temporaryLabel(temp)}</p>}
      <div class="row">
        {any && (
          <button
            data-testid="temp-hide"
            title="Vybrané dočasně skrýt v okně"
            onClick={() => hideSelection(s)}
          >
            Skrýt <kbd>Alt+H</kbd>
          </button>
        )}
        {any && (
          <button
            data-testid="temp-isolate"
            title="V okně ukázat jen vybrané"
            onClick={() => isolateSelection(s)}
          >
            Izolovat <kbd>Alt+I</kbd>
          </button>
        )}
        {temp && (
          <button data-testid="temp-show-all" title="Zrušit dočasné skrytí" onClick={() => resetTemporary(s)}>
            Zobrazit vše <kbd>Alt+R</kbd>
          </button>
        )}
      </div>
    </section>
  );
}
