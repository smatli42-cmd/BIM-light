// Vrstvy ze spodní lišty (koncepce rozhraní, část 2 G): kombinace vrstev a rychlé volby. Vše přes
// příkazy jádra (view.setLayerCombination, view.setLayerStates) – jeden krok Zpět.
import {
  layerChildren,
  layerIdOf,
  layerPath,
  layerCombinationOf,
  layerState,
  treeLayerIdOf,
  type GraphicView,
  type Id,
} from '@bim-light/core';
import { activeTabOf, shownView, windowSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { active3d, is3DFocused } from '../../view3d/state.ts';

/** Název kombinace vrstev okna (H1b: pohled si ji pamatuje), s místní úpravou „(upraveno)“. */
export function comboLabel(s: Session): string {
  const { view } = layerTarget(s);
  const name = layerCombinationOf(s.model.display, view)?.name ?? 'Vše';
  return Object.keys(view.local.layerStates ?? {}).length ? `${name} (upraveno)` : name;
}

/**
 * Vrstvy vybraných prvků – pro každý druh z registru (revize 63-1): vrstva kategorie prvku, u anotace její
 * skupina anotací. Vybraná deska, střecha, trám, schodiště i zábradlí tak dají svou vrstvu stejně jako stěna.
 */
export function selectedLayers(s: Session): Id[] {
  const layers = s.selection.ids().map((id) => layerIdOf(s.model, id));
  return [...new Set(layers.filter((id): id is Id => !!id))];
}

type States = Record<Id, { visible: boolean }>;

/** Pohled okna, kde se pracuje, a příkaz pro jeho vrstvy (stejně jako panel Vrstvy a fáze v liště). */
export function layerTarget(s: Session): { view: GraphicView; plan: boolean; set: (states: States) => void } {
  if (is3DFocused(s)) {
    const v = active3d(s);
    const set = (states: States) => s.run('view3d.setLayerStates', { viewId: v.id, states });
    return { view: v, plan: false, set };
  }
  const sec = windowSection(s, s.active);
  if (sec) {
    const set = (states: States) => s.run('section.setLayerStates', { sectionId: sec.id, states });
    return { view: sec, plan: false, set };
  }
  const re = s.model.roomElevations[activeTabOf(s, 'roomElevation') ?? ''];
  if (re) {
    const set = (states: States) => s.run('roomElevation.setLayerStates', { roomElevationId: re.id, states });
    return { view: re, plan: false, set };
  }
  const v = shownView(s);
  return { view: v, plan: true, set: (states) => s.run('view.setLayerStates', { viewId: v.id, states }) };
}

/**
 * Přepnout zobrazené / skryté (\). Strom vrstev (navrh-hladiny-kategorie 4.1): přepínají se listy, rodiči
 * se zapnou – jinak by skrytý rodič schoval i zapnuté děti.
 */
export function invertLayers(s: Session) {
  const d = s.model.display;
  const { view, set } = layerTarget(s);
  const states = Object.fromEntries(
    Object.keys(d.layers).map((id) => {
      const leaf = layerChildren(d, id).length === 0;
      return [id, { visible: leaf ? !layerState(d, view, id).visible : true }];
    }),
  );
  set(states);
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
  layerTarget(s).set(Object.fromEntries(ids.map((id) => [id, { visible: false }])));
}

/** Příkazy vrstev pohledu, řezu, výkresu místnosti i 3D: stav vrstvy, vrstev a kombinace. */
const LAYER_COMMAND = /^(view|section|roomElevation|view3d)\.setLayer(State|States|Combination)$/;

/** Je poslední krok Zpět změna vrstev? */
export const lastIsLayerChange = (s: Session) => LAYER_COMMAND.test(s.editor.lastCommand ?? '');
