// Předlohy nového podhledu (maketa, stav #novy): vestavěné z jádra a vlastní uložené v prohlížeči tlačítkem Uložit jako
// předlohu. Tvar předlohy počítá dotaz ceiling.asPreset, podhled z ní zakládá ceiling.create (recipe).
import {
  isCeilingPreset,
  presetOf,
  uniqueName,
  type CeilingPreset,
  type CeilingPresetKey,
  type CeilingSolved,
} from '@bim-light/core';
import { stropOn } from './ceiling-flags.ts';
import { readStored, writeStored, type StoredSpec } from '../platform/stored.ts';
import type { Session } from './session.ts';

/** Víc obrázků by panel zahltilo; nejstarší předloha uvolní místo nové. */
const MOST = 12;

const STORED: StoredSpec<readonly CeilingPreset[]> = {
  key: 'bim-light.ceiling-presets',
  version: 1,
  fallback: () => [],
  parse: (data) => (Array.isArray(data) ? data.filter(isCeilingPreset).slice(-MOST) : undefined),
};

/** Vybraná předloha: klíč vestavěné (ostrůvek s LED zakládá vlastní příkaz), nebo název vlastní. */
export type PresetChoice = { readonly key: CeilingPresetKey | 'ledIsland' } | { readonly own: string };

const chosen = new WeakMap<Session, PresetChoice>();

export const ownPresets = (): readonly CeilingPreset[] => readStored(STORED);

export function presetChoice(s: Session): PresetChoice {
  const c = chosen.get(s) ?? { key: 'flat' };
  return 'own' in c && !ownPresets().some((p) => p.name === c.own) ? { key: 'flat' } : c;
}

/** Zakládá se hotový ostrůvek s LED? */
export function islandChosen(s: Session): boolean {
  const c = presetChoice(s);
  return stropOn() && 'key' in c && c.key === 'ledIsland';
}

export function choosePreset(s: Session, c: PresetChoice) {
  chosen.set(s, c);
  s.changed();
}

/** Parametry předlohy pro ceiling.create; rovný podhled žádné nemá. */
export function presetParams(s: Session): Record<string, unknown> {
  const c = presetChoice(s);
  if ('own' in c) return { recipe: ownPresets().find((p) => p.name === c.own) };
  return c.key === 'flat' || c.key === 'ledIsland' ? {} : { preset: c.key };
}

export function savePreset(s: Session, solved: CeilingSolved) {
  const list = ownPresets();
  const base = solved.room?.name || 'Vlastní podhled';
  const names = list.map((p) => p.name);
  const name = uniqueName(names, base, (i) => `${base} ${i}`);
  writeStored(STORED, [...list, presetOf(s.model, solved, name)].slice(-MOST));
  s.toast('Předloha je uložená a příště bude mezi obrázky u nového podhledu.');
}

export function deletePreset(s: Session, name: string) {
  writeStored(
    STORED,
    ownPresets().filter((p) => p.name !== name),
  );
  s.changed();
}
