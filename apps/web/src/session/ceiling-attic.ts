// Nový podhled v podkroví (P10): kudy povede, zvolí se obrázkem ještě před kliknutím do místnosti. Stav rozhraní mimo model.
import { atticFits, type AtticPath, type Id } from '@bim-light/core';
import { flag } from '../flags.ts';
import { choosePreset, presetChoice } from './ceiling-presets.ts';
import type { Session } from './session.ts';

export const atticOn = (): boolean => flag('podhledy-podkrovi');

const chosen = new WeakMap<Session, AtticPath | null>();

/** Zvolená cesta nového podhledu; null = vodorovný. */
export const newAttic = (s: Session): AtticPath | null => {
  const c = presetChoice(s);
  // Vybraná předloha s úrovněmi volbu podkroví zruší.
  const flat = 'key' in c && c.key === 'flat';
  return atticOn() && flat ? (chosen.get(s) ?? null) : null;
};

export function setNewAttic(s: Session, path: AtticPath | null) {
  chosen.set(s, path);
  // Předloha s úrovněmi patří vodorovnému podhledu; úrovně jdou do podkroví přidat potom.
  if (path) choosePreset(s, { key: 'flat' });
  s.changed();
}

/** Je na podlaží místnost pod šikmou střechou? */
export const atticHere = (s: Session): boolean =>
  atticOn() && Object.values(s.model.rooms).some((r) => r.storeyId === s.storeyId && atticFits(s.model, r));

/** Cesta pro tuhle místnost; pod rovným stropem platí zadaná výška jako jindy. */
export function atticFor(s: Session, roomId: Id | undefined): AtticPath | null {
  const room = roomId ? s.model.rooms[roomId] : undefined;
  return room && atticFits(s.model, room) ? newAttic(s) : null;
}
