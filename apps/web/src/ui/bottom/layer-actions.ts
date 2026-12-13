// Vrstvy ze spodní lišty (koncepce rozhraní, část 2 G): kombinace vrstev a rychlé volby. Vše přes
// příkazy jádra (view.setLayerCombination, view.setLayerStates) – jeden krok Zpět.
import {
  layerChildren,
  layerIdOf,
  layerPath,
  layerState,
  styleOfView,
  treeLayerIdOf,
  type Id,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';

/** Název aktuální kombinace vrstev okna (nebo „upraveno“). */
export function comboLabel(s: Session): string {
  const d = s.model.display;
  const local = s.view.local.layerStates;
  const styleCombo = d.layerCombinations[styleOfView(d, s.view).layerCombinationId];
  if (!local) return styleCombo?.name ?? 'Vše';
  const same = Object.values(d.layerCombinations).find(
    (c) => JSON.stringify(c.states) === JSON.stringify(local),
  );
  return same?.name ?? 'upraveno';
}

/**
 * Vrstvy vybraných prvků – pro každý druh z registru (revize 63-1): vrstva kategorie prvku, u anotace její
 * skupina anotací. Vybraná deska, střecha, trám, schodiště i zábradlí tak dají svou vrstvu stejně jako stěna.
 */
export function selectedLayers(s: Session): Id[] {
  const layers = s.selection.ids().map((id) => layerIdOf(s.model, id));
  return [...new Set(layers.filter((id): id is Id => !!id))];
}

const setStates = (s: Session, states: Record<Id, { visible: boolean }>) =>
  s.run('view.setLayerStates', { viewId: s.view.id, states });

/**
 * Přepnout zobrazené / skryté (\). Strom vrstev (navrh-hladiny-kategorie 4.1): přepínají se listy, rodiči
 * se zapnou – jinak by skrytý rodič schoval i zapnuté děti.
 */
export function invertLayers(s: Session) {
  const d = s.model.display;
  const states = Object.fromEntries(
    Object.keys(d.layers).map((id) => {
      const leaf = layerChildren(d, id).length === 0;
      return [id, { visible: leaf ? !layerState(d, s.view, id).visible : true }];
    }),
  );
  setStates(s, states);
}

/** Skrýt vrstvy označených prvků (`others` = naopak skrýt všechny ostatní). */
export function hideSelectedLayers(s: Session, others: boolean) {
  const d = s.model.display;
  const sel = new Set(selectedLayers(s));
  if (!sel.size) return s.toast('Nejdřív vyber prvky.', 'bad');
  // „Skrýt ostatní“ nesmí skrýt rodiče vybraných (skrytý rodič schová děti) ani jejich podkategorie; u anotace
  // ani její kategorii ve stromu (Anotace › Kóty), jinak by zmizela i vybraná kóta (kontrola rozdílu H1).
  const tree = s.selection.ids().map((id) => treeLayerIdOf(s.model, id));
  const roots = [...sel, ...tree.filter((id): id is Id => !!id)];
  const keep = new Set(roots.flatMap((id) => layerPath(d, id).map((l) => l.id)));
  const inSelected = (id: Id) => layerPath(d, id).some((l) => sel.has(l.id));
  const ids = Object.keys(d.layers).filter((id) => (others ? !keep.has(id) && !inSelected(id) : sel.has(id)));
  setStates(s, Object.fromEntries(ids.map((id) => [id, { visible: false }])));
}

const LAYER_LABELS = new Set(['Vrstvy v pohledu', 'Vrstva v pohledu', 'Kombinace vrstev']);

/** Je poslední krok Zpět změna vrstev? */
export const lastIsLayerChange = (s: Session) =>
  LAYER_LABELS.has(s.editor.history[s.editor.history.length - 1] ?? '');
