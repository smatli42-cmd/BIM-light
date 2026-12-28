// Otisky nastavení projektu ve chvíli vzniku ze šablony (návrh šablon a pohledů 5.3): výchozí stav, proti
// kterému projekt později pozná, co se změnilo v šabloně a co v něm. Stejný otisk počítá i převzetí (transfer.ts).
import { comparable, withOwnLabelTypes } from '../clipboard/def-rules.ts';
import type { Model } from '../model/types.ts';
import { fingerprint, fingerprintKey } from './fingerprint.ts';
import { withDrawings } from './drawn.ts';
import { GLOBAL_ITEMS } from './globals.ts';
import { offered } from './package.ts';
import { GLOBALS_PART, STANDARDS_PARTS } from './parts.ts';

/** Otisk každé položky nastavení modelu pod klíčem „část/id“ (id šablony = id v novém projektu). */
export function originPrints(model: Model): Record<string, string> {
  // Neupravené typy popisek projekt neukládá, šablona je ale nabízí stejně jako upravené (package.ts).
  const m = withDrawings(withOwnLabelTypes(model));
  const out: Record<string, string> = {};
  for (const part of STANDARDS_PARTS)
    for (const rec of offered(m, part))
      out[fingerprintKey(part.slot as string, rec.id)] = fingerprint(comparable(part.slot as string, rec));
  for (const g of GLOBAL_ITEMS) out[fingerprintKey(GLOBALS_PART, g.key)] = fingerprint(g.get(m));
  return out;
}
