// Název stylu je v projektu jedinečný (nález SP1-1): podle názvu se poznají „vlastní“ kombinace stylu, páruje
// se podle něj převzetí nastavení z jiného projektu a rozhraní z něj skládá testovací id.
import type { Id } from '../../ids/index.ts';
import type { DisplaySettings } from '../../style/types.ts';
import { fail } from '../types.ts';

/** Název nového nebo přejmenovaného stylu: neprázdný a jiný styl ho nemá (`exceptId` = přejmenovávaný styl). */
export function styleName(d: DisplaySettings, raw: string, exceptId?: Id): string {
  const name = raw.trim();
  if (!name) fail('invalid', 'Styl musí mít název');
  if (Object.values(d.styles).some((s) => s.id !== exceptId && s.name === name))
    fail('invalid', `Styl „${name}“ už v projektu je – zvolte jiný název`);
  return name;
}

/** Výchozí název kopie: „Název (kopie)“, při shodě „Název (kopie 2)“… */
export function copyName(d: DisplaySettings, base: string): string {
  const taken = new Set(Object.values(d.styles).map((s) => s.name));
  let name = `${base} (kopie)`;
  for (let n = 2; taken.has(name); n++) name = `${base} (kopie ${n})`;
  return name;
}
