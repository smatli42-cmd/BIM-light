// Nový prvek, který filtr rekonstrukce pohledu skrývá, nezmizí potichu (zkušební stavby 2-2): v pohledu „Stávající
// stav“ se stav nových prvků „nový“ neukáže, klik by vypadal, že nic neudělal, a další by prvek zdvojil. Stav ani
// filtr se nemění (volí je uživatel), hláška řekne, proč prvek není vidět a co s tím.
import { phaseFilterOf, phaseHiddenStatuses, recordOf } from '@bim-light/core';
import { shownView } from './section-windows.ts';
import type { Session } from './session.ts';

const NAMES: Readonly<Record<string, string>> = {
  new: 'nový',
  existing: 'stávající',
  demolished: 'bourání',
};

/** Text upozornění, když pohled právě vytvořené prvky nekreslí; null = vidět jsou. */
export function phaseNote(s: Session, created: readonly string[]): string | null {
  const filterId = phaseFilterOf(s.model.display, shownView(s));
  if (!filterId || !created.length) return null;
  const hidden = phaseHiddenStatuses(s.model, shownView(s));
  const status = created
    .map((id) => (recordOf(s.model, id) as { status?: string } | undefined)?.status)
    .find((x) => x !== undefined && hidden.includes(x));
  if (!status) return null;
  const phase = s.model.display.overrideCombinations[filterId]?.name.replace(/^Fáze – /, '') ?? '';
  return `Vloženo se stavem „${NAMES[status] ?? status}“, který fáze „${phase}“ nekreslí. Změň Stav nových prvků, nebo Fázi pohledu.`;
}
