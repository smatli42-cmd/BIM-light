// Rovina střešního okna po úpravě obrysu střechy (návrh střešních oken, Rozhodl Code 1; jako přesun otvoru
// ve stěně): okno je uložené číslem hrany obrysu a polohou s od jejího začátku. Když se obrys přečísluje
// (jiný počáteční bod, vložený nebo smazaný bod), najde se hrana se stejným směrem okapu na téže přímce,
// na které leží střed okna, a s se přepočítá od jejího začátku (společně s vikýřem, roof/rehost.ts).
import { rehostOnEdge } from '../roof/rehost.ts';
import type { Roof } from '../roof/types.ts';
import type { RoofOpeningPlace } from '../slab-opening/types.ts';

/** Poloha okna v novém obrysu (stejná hodnota, když se hrana nezměnila nebo náhrada není). */
export function rehostRoofPlace(old: Roof, next: Roof, p: RoofOpeningPlace): RoofOpeningPlace {
  const { edge, s } = rehostOnEdge(old, next, p.edge, p.s);
  return edge === p.edge && Math.abs(s - p.s) < 1e-9 ? p : { ...p, edge, s };
}
