// Nápověda ve spodní liště nad výkresem a výkazem: rady k půdorysu („klikni na stěnu“) tam neplatí
// (zkušební stavby 7-3).
import { siteSheetHint } from './site-ui.ts';
import { windowSchedule, windowSheet } from './section-windows.ts';
import type { Session } from './session.ts';
import { is3DFocused } from '../view3d/state.ts';

/** Nápověda nástroje Výběr v okně s výkresem nebo výkazem; jinde null. */
export function pageHint(s: Session): string | null {
  if (is3DFocused(s) || s.tool.id !== 'select') return null;
  const sheet = windowSheet(s, s.active);
  if (sheet)
    return (
      siteSheetHint(s.model, sheet) ??
      (sheet.drawings.length
        ? 'Klik vybere kresbu, tažením ji posuneš. Dvojklik otevře její pohled, Del ji z výkresu odebere.'
        : 'Prázdný výkres. Umístit pohled nebo Umístit výkaz je v paletě vlevo.')
    );
  return windowSchedule(s, s.active)
    ? 'Řádky výkazu se počítají z modelu. Sloupce a filtr nastavíš ozubeným kolem vpravo nahoře.'
    : null;
}
