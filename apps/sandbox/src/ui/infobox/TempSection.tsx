// Info box › Zobrazení v okně (Revit „Dočasně skrýt / izolovat“ v liště pohledu, Archicad „Skrýt vybrané“):
// skrýt výběr, izolovat výběr, zobrazit vše – v okně, ve kterém se pracuje (3D, řez, půdorys). Navíc
// trvalé Skrýt v pohledu (Revit Skrýt v pohledu – prvky) a Odkrýt vše (session/hidden.ts).
import type { Id } from '@bim-light/core';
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
import { hiddenIn, hideInView, unhideInView } from '../../session/hidden.ts';

/** Trvalé Skrýt v pohledu a Odkrýt vše (Revit Skrýt v pohledu – prvky). */
function HiddenButtons(p: { s: Session; viewId: Id; any: boolean; hidden: number }) {
  const { s, viewId } = p;
  return (
    <>
      {p.any && (
        <button
          data-testid="view-hide"
          title="Vybrané skrýt v tomto pohledu (pohled si to pamatuje)"
          onClick={() => hideInView(s, viewId)}
        >
          Skrýt v pohledu
        </button>
      )}
      {p.hidden > 0 && (
        <button
          data-testid="view-unhide-all"
          title="Odkrýt prvky skryté v pohledu"
          onClick={() => unhideInView(s, viewId)}
        >
          Odkrýt vše
        </button>
      )}
    </>
  );
}

export function TempSection({ s }: { s: Session }) {
  const viewId = activeViewId(s);
  const temp = temporaryOf(s, viewId);
  const any = selectedElements(s).length > 0;
  const hidden = hiddenIn(s, viewId).length;
  if (!any && !temp && !hidden) return null;
  return (
    <section data-testid="temp-section">
      <h2>Zobrazení v okně{is3DFocused(s) ? ' (3D)' : ''}</h2>
      {temp && <p class="hint">{temporaryLabel(temp)}</p>}
      {hidden > 0 && <p class="hint">Skryto v pohledu: {hidden}</p>}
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
        <HiddenButtons s={s} viewId={viewId} any={any} hidden={hidden} />
        {temp && (
          <button data-testid="temp-show-all" title="Zrušit dočasné skrytí" onClick={() => resetTemporary(s)}>
            Zobrazit vše <kbd>Alt+R</kbd>
          </button>
        )}
      </div>
    </section>
  );
}
