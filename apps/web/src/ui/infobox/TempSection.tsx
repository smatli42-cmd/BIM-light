// Info box › Zobrazení v okně (Revit „Dočasně skrýt / izolovat“ v liště pohledu, Archicad „Skrýt vybrané“):
// skrýt výběr, izolovat výběr, zobrazit vše – v okně, ve kterém se pracuje (3D, řez, půdorys). Navíc
// trvalé Skrýt v pohledu (Revit Skrýt v pohledu – prvky) a Odkrýt vše (session/hidden.ts). Tlačítka jsou malá
// a zalamují se, aby se vešla i do úzkého panelu (připomínka uživatele 2026-11-30); zkratky jsou v bublině.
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
import { sadaOkna } from '../../session/sada-okna.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { hiddenIn, hideInView, unhideInView } from '../../session/hidden.ts';

/** Ať je poznat, že prvky neskrývá sada: přepnutí sady je nevrátí (rozhodnutí uživatele 2027-01-01). */
const hiddenText = (n: number): string =>
  sadaOkna()
    ? `Ručně skryto v pohledu: ${n} – neskrývá je sada, zůstanou skryté i v jiné`
    : `Skryto v pohledu: ${n}`;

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
      {hidden > 0 && <p class="hint">{hiddenText(hidden)}</p>}
      <div class="temp-buttons" data-testid="temp-buttons">
        {any && (
          <button
            data-testid="temp-hide"
            title="Vybrané dočasně skrýt v okně – Alt+H"
            onClick={() => hideSelection(s)}
          >
            Skrýt
          </button>
        )}
        {any && (
          <button
            data-testid="temp-isolate"
            title="V okně ukázat jen vybrané – Alt+I"
            onClick={() => isolateSelection(s)}
          >
            Izolovat
          </button>
        )}
        <HiddenButtons s={s} viewId={viewId} any={any} hidden={hidden} />
        {temp && (
          <button
            data-testid="temp-show-all"
            title="Zrušit dočasné skrytí – Alt+R"
            onClick={() => resetTemporary(s)}
          >
            Zobrazit vše
          </button>
        )}
      </div>
    </section>
  );
}
