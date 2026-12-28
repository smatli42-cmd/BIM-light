// Mezivýsledek jako jeden vstup sledovaného výpočtu (solids-3d/scene-track.ts). Skříň pod střechou čte střechy a
// desky celého domu, ale záleží jí jen na spodním líci střech: bez této pomůcky ji přepočítá každá změna kterékoli
// desky. `readValue` spočítá mezivýsledek z původního modelu (kde ho drží jeho mezipaměť) a zapíše ho jako vstup,
// který se při ověření porovná hodnotou. Mimo sledovaný výpočet se jen zavolá `at`.
import type { Model } from '../model/types.ts';

type NoteValue = <T>(key: string, at: (m: Model) => T) => T;
const notes = new WeakMap<Model, NoteValue>();

/** Model, který si čtené mezivýsledky zapisuje (zakládá jen scene-track.ts). */
export const noteValues = (m: Model, note: NoteValue) => void notes.set(m, note);

/**
 * Hodnota `at(model)`. `key` ji musí jednoznačně určit (název výpočtu a všechno, co do něj vstupuje mimo model);
 * `at` smí z modelu číst cokoli, ale jen ze svého parametru.
 */
export function readValue<T>(m: Model, key: string, at: (m: Model) => T): T {
  const note = notes.get(m);
  return note ? note(key, at) : at(m);
}
