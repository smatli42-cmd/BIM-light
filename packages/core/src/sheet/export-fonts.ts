// Písma, která výkresy chtějí: export do PDF je musí mít vložená v souboru, hostitel podle seznamu načte jejich soubory.
import type { Model } from '../model/types.ts';

/** Pod čím je v modelu název písma: písmo výkresu ve stylu, písmo kót, textů a popisek (i přepsané u jednoho prvku). */
const FONT_KEYS: ReadonlySet<string> = new Set(['font', 'drawingFont', 'fontFamily']);

/** Názvy písem použitých kdekoli v projektu, každé jednou. */
export function modelFonts(m: Model): string[] {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (typeof x !== 'string') walk(x);
      else if (FONT_KEYS.has(k) && x.trim()) out.add(x.trim());
    }
  };
  walk(m);
  return [...out];
}
