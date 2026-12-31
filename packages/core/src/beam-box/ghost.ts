// Kaslík, který v modelu ještě není: základ záznamu pro příkaz a obrys pro náhled nástroje. Náhled se počítá nad modelem
// bez změny, takže pohyb myši nepřepočítává stěny, podhledy ani střechy.
import type { Vec2 } from '../geometry/index.ts';
import { IFC_CLASS } from '../model/categories.ts';
import type { Model } from '../model/types.ts';
import { beamsProblem, boxBeams } from './hull.ts';
import { boxEdges } from './outline.ts';
import { solveBox } from './solve.ts';
import { BOX_GAP, type BeamBox } from './types.ts';

export type BoxPlace = Pick<BeamBox, 'id' | 'storeyId' | 'status' | 'variant' | 'host'>;

/** Záznam s výchozími údaji: mezery 10 mm, čela podle podhledu, ostatní podle trámu a souseda. */
export const bareBox = (place: BoxPlace): BeamBox => ({
  ...{ ifcClass: IFC_CLASS.ceiling, category: 'ceiling', discipline: 'architecture' },
  ...place,
  gaps: { left: BOX_GAP, right: BOX_GAP, bottom: BOX_GAP },
  faces: { left: 'auto', right: 'auto' },
});

/** Hrany kaslíku, který by na místě vznikl; prázdné = vzniknout nemůže. */
export function ghostEdges(m: Model, place: Omit<BoxPlace, 'id' | 'variant'>): Vec2[][] {
  const box = bareBox({ ...place, id: '', variant: { kind: 'main' } });
  if (beamsProblem(m, boxBeams(m, box))) return [];
  const s = solveBox(m, box);
  return s ? boxEdges(s) : [];
}
