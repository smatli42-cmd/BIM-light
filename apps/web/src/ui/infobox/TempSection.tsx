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
import { is3DFocused } from '../../view3d/state.ts';
import {
  hiddenIn,
  hideInSet,
  hideInView,
  saveHiddenToSet,
  setHidden,
  unhideInView,
} from '../../session/hidden.ts';
import { hiddenCategoryRows } from '../../session/hide-category.ts';
import { HiddenCategoryList, HideCategoryButton } from './HideCategory.tsx';
import { SetHiddenList } from './SetHidden.tsx';

/** Ať je poznat, že prvky neskrývá sada: přepnutí sady je nevrátí (rozhodnutí uživatele 2027-01-01). */
const hiddenText = (n: number): string =>
  `Ručně skryto v pohledu: ${n} – neskrývá je sada, zůstanou skryté i v jiné`;

/** Trvalé Skrýt v pohledu a Odkrýt vše (Revit Skrýt v pohledu – prvky). */
function HiddenButtons(p: { s: Session; viewId: Id; any: boolean; hidden: number; set: string | undefined }) {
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
      {p.any && p.set && (
        <button
          data-testid="set-hide"
          title={`Vybrané skrýt ve všech pohledech se sadou ${p.set}, i v nových`}
          onClick={() => hideInSet(s)}
        >
          Skrýt v sadě
        </button>
      )}
      {p.any && <HideCategoryButton s={s} />}
      {p.hidden > 0 && (
        <button
          data-testid="view-unhide-all"
          title="Odkrýt prvky skryté v pohledu"
          onClick={() => unhideInView(s, viewId)}
        >
          Odkrýt vše
        </button>
      )}
      {p.hidden > 0 && p.set && (
        <button
          data-testid="hidden-to-set"
          title={`Skryje je sada ${p.set} ve všech svých pohledech; v jiné sadě budou vidět`}
          onClick={() => saveHiddenToSet(s, viewId)}
        >
          Uložit do sady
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
  const set = setHidden(s);
  if (!any && !temp && !hidden && !set?.ids.length && !hiddenCategoryRows(s).length) return null;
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
        <HiddenButtons s={s} viewId={viewId} any={any} hidden={hidden} set={set?.name} />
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
      <SetHiddenList s={s} />
      <HiddenCategoryList s={s} />
    </section>
  );
}
