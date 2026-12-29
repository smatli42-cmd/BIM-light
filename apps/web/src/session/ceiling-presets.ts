// Předlohy nového podhledu (maketa, stav #novy): vestavěné z jádra a vlastní uložené tlačítkem Uložit jako předlohu.
// Vlastní se ukládají do prohlížeče i do projektu (příkaz ceilingPreset.save), takže je nese soubor a šablona;
// panel ukazuje obojí dohromady. Podhled z předlohy zakládá ceiling.create (recipe).
import {
  isCeilingPreset,
  presetOf,
  presetRows,
  uniqueName,
  type CeilingPreset,
  type CeilingPresetKey,
  type CeilingSolved,
  type PresetRow,
} from '@bim-light/core';
import { readStored, writeStored, type StoredSpec } from '../platform/stored.ts';
import type { Session } from './session.ts';

const STORED: StoredSpec<readonly CeilingPreset[]> = {
  key: 'bim-light.ceiling-presets',
  version: 1,
  fallback: () => [],
  parse: (data) => (Array.isArray(data) ? data.filter(isCeilingPreset) : undefined),
};

/** Vybraná předloha: klíč vestavěné (ostrůvek s LED zakládá vlastní příkaz, words = rovný a popis slovy), nebo řádek vlastní (`PresetRow.key`). */
export type PresetChoice =
  { readonly key: CeilingPresetKey | 'ledIsland' | 'words' } | { readonly own: string };

const chosen = new WeakMap<Session, PresetChoice>();

/** Předlohy uložené v prohlížeči. */
export const ownPresets = (): readonly CeilingPreset[] => readStored(STORED);

/** Vlastní předlohy prohlížeče i projektu, stejné jen jednou. */
export const ownPresetRows = (s: Session): PresetRow[] => presetRows(s.model, ownPresets());

export function presetChoice(s: Session): PresetChoice {
  const c = chosen.get(s) ?? { key: 'flat' };
  return 'own' in c && !ownPresetRows(s).some((r) => r.key === c.own) ? { key: 'flat' } : c;
}

/** Vybraná vlastní předloha. */
export function chosenOwn(s: Session): PresetRow | undefined {
  const c = presetChoice(s);
  return 'own' in c ? ownPresetRows(s).find((r) => r.key === c.own) : undefined;
}

/** Zakládá se hotový ostrůvek s LED? */
export function islandChosen(s: Session): boolean {
  const c = presetChoice(s);
  return 'key' in c && c.key === 'ledIsland';
}

/** Po založení se podhled popíše slovy? */
export function wordsChosen(s: Session): boolean {
  const c = presetChoice(s);
  return 'key' in c && c.key === 'words';
}

export function choosePreset(s: Session, c: PresetChoice) {
  chosen.set(s, c);
  s.changed();
}

/** Parametry předlohy pro ceiling.create; rovný podhled žádné nemá. */
export function presetParams(s: Session): Record<string, unknown> {
  const c = presetChoice(s);
  if ('own' in c) return { recipe: chosenOwn(s)?.preset };
  return c.key === 'flat' || c.key === 'ledIsland' || c.key === 'words' ? {} : { preset: c.key };
}

export function savePreset(s: Session, solved: CeilingSolved) {
  const base = solved.room?.name || 'Vlastní podhled';
  const names = ownPresetRows(s).map((r) => r.preset.name);
  const name = uniqueName(names, base, (i) => `${base} ${i}`);
  const preset = presetOf(s.model, solved, name);
  if (!s.run('ceilingPreset.save', { ceilingId: solved.ceiling.id, name }).ok) return;
  writeStored(STORED, [...ownPresets(), preset]);
  s.toast('Předloha je uložená a příště bude mezi obrázky u nového podhledu.');
}

/** Předlohy, které má jen prohlížeč: soubor ani šablona je zatím nenesou. */
export const browserOnlyPresets = (s: Session): CeilingPreset[] =>
  ownPresetRows(s).flatMap((r) => (r.projectId ? [] : [r.preset]));

/** Přidá do projektu všechny předlohy, které má jen prohlížeč (jeden krok Zpět); v prohlížeči zůstanou. */
export function addBrowserPresets(s: Session): number {
  const recipes = browserOnlyPresets(s);
  return recipes.length && s.run('ceilingPreset.save', { recipes }).ok ? recipes.length : 0;
}

/** Smaže předlohu všude, kde řádek leží. */
export function deletePreset(s: Session, key: string) {
  const row = ownPresetRows(s).find((r) => r.key === key);
  if (!row) return;
  if (row.projectId && !s.run('ceilingPreset.delete', { presetId: row.projectId }).ok) return;
  if (row.browser)
    writeStored(
      STORED,
      ownPresets().filter((p) => p.name !== key),
    );
  s.changed();
}
