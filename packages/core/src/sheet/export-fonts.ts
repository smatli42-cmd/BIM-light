// Písma, která výkresy chtějí: export do PDF je musí mít vložená v souboru, hostitel podle seznamu načte jejich soubory.
import type { Model } from '../model/types.ts';
import { DEFAULT_DRAWING_FONT } from '../style/font-name.ts';
import { scheduleStyle } from '../table-style/resolve.ts';

/** Pod čím je v modelu název písma: písmo výkresu ve stylu, písmo kót, textů a popisek (i přepsané u jednoho prvku). */
const FONT_KEYS: ReadonlySet<string> = new Set(['font', 'drawingFont', 'fontFamily']);

/** Názvy písem použitých kdekoli v projektu, každé jednou; výchozí písmo výkresu v modelu uložené není, patří tam vždy. */
export function modelFonts(m: Model): string[] {
  const out = new Set<string>([DEFAULT_DRAWING_FONT]);
  const walk = (v: unknown): void => {
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (typeof x !== 'string') walk(x);
      else if (FONT_KEYS.has(k) && x.trim()) out.add(x.trim());
    }
  };
  walk(m);
  // Styl z programu v modelu uložený není, jeho písmo ale výkaz na výkrese má.
  for (const d of Object.values(m.schedules)) if (d.look) walk(scheduleStyle(m, d).parts);
  return [...out];
}
