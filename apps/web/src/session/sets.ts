// Sady zobrazení a pracovní okno podlaží (koncepce rozhraní, část 4): přepínač sad nahoře překreslí
// pracovní okno (u otevřeného řezu změní styl řezu, okno zůstane) a filtruje Obsah; uložené pohledy se nemění. Vše přes příkazy jádra.
import { oneStep, undoFloor } from './history.ts';
import { openInActive } from './windows.ts';
import { windowSection } from './section-windows.ts';
import { currentTab } from './tabs.ts';
import { workingViewOf, type Id, type Model } from '@bim-light/core';
import type { Session } from './session.ts';

/**
 * Aktuální sada = styl řezu v aktivním okně, jinak styl pracovního okna podlaží (koncepce rozhraní, část 4). Vždy
 * z modelu: zapamatovaná volba by se rozešla s oknem, kterému styl změnila AI nebo „Uložit jako nový styl“.
 */
export function currentSet(s: Session): Id {
  // Okno s řezem ukazuje styl řezu (řez má vlastní styl, základ 26).
  const sec = windowSection(s, s.active);
  if (sec) return sec.styleId;
  return workingViewOf(s.model, s.storeyId)?.styleId ?? s.view.styleId;
}

/**
 * Prohlížení nedělá kroky Zpět (04-4; Archicad, nastavení pohledu není v historii). Uvnitř hranice Zpět (úprava
 * skupiny, otevřené okno) krok zůstane: Zrušit tam vrací model zapamatovaný při otevření.
 */
const quiet = (s: Session): boolean => !undoFloor(s);

/** Tiché přepnutí jen ve starších krocích s jiným stylem: stejný styl znovu by v nich zrušil místní úpravy. */
const quietStyle = (s: Session, styleOf: (m: Model) => Id | undefined, styleId: Id) =>
  quiet(s) && ((m: Model) => styleOf(m) !== styleId);

/** Otevře pracovní okno podlaží (vytvoří ho, když ve starém projektu chybí). */
export function openStorey(s: Session, storeyId: Id, styleId = currentSet(s)): void {
  let w = workingViewOf(s.model, storeyId);
  if (!w) {
    const params = { storeyId, styleId, scale: s.view.scale, saved: false };
    const r = s.run('view.create', params, quiet(s));
    w = r.ok && r.created[0] ? (s.model.views[r.created[0]] ?? null) : null;
  }
  if (w) openInActive(s, w.id);
}

/**
 * Přepne sadu: pracovní okno aktuálního podlaží se otevře a všechna okna, která ukazují pracovní okno
 * podlaží (i ve druhém okně vedle nebo zrovna zavřená), dostanou styl sady; uložené pohledy se nemění. Obsah sadu filtruje.
 */
export function switchSet(s: Session, styleId: Id): void {
  oneStep(s, 'Přepnout sadu', () => applySet(s, styleId));
  s.changed();
}

function applySet(s: Session, styleId: Id) {
  // Okno s řezem / výkazem zůstane, jak je (hlášení uživatele 2026-11-27): řez dostane styl sady,
  // pracovní okna podlaží níže také; jen okno s půdorysem se přepne na pracovní okno podlaží.
  const w = s.windows[s.active];
  const kind = w ? currentTab(s, w).kind : 'plan';
  const sec = windowSection(s, s.active);
  if (sec && sec.styleId !== styleId) {
    const q = quietStyle(s, (m) => m.sections[sec.id]?.styleId, styleId);
    s.run('section.update', { sectionId: sec.id, styleId }, q);
  }
  if (kind === 'plan') openStorey(s, s.storeyId, styleId);
  restyleWorking(s, styleId);
}

/** Otevře pracovní okno podlaží v sadě; řez, uložený pohled ani 3D, které v okně bylo, svou sadu nezmění. */
export function openWorkingSet(s: Session, styleId: Id): void {
  oneStep(s, 'Pracovní okno v sadě', () => (openStorey(s, s.storeyId, styleId), restyleWorking(s, styleId)));
  s.changed();
}

/** Sada pracovních oken: dostanou ji pracovní okna všech podlaží. */
function restyleWorking(s: Session, styleId: Id) {
  // I podlaží, které zrovna není vidět: jinak se později otevře ve staré sadě a lišta ukazuje novou.
  const working = Object.keys(s.model.storeys).flatMap((id) => workingViewOf(s.model, id)?.id ?? []);
  const ids = new Set([...s.windows.map((w) => w.viewId), ...working]);
  for (const id of ids) {
    const v = s.model.views[id];
    if (!v || v.saved || v.styleId === styleId) continue;
    s.run(
      'view.setStyle',
      { viewId: id, styleId },
      quietStyle(s, (m) => m.views[id]?.styleId, styleId),
    );
  }
}
