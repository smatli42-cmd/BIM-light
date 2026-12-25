// Typy knihovny povinných hran sítě terénu. Knihovna dodává jen zdrojový TypeScript, který naším přísným
// nastavením neprojde, proto ji tsconfig.base.json (`paths`) nahradí tímhle popisem.
import type Delaunator from 'delaunator';

export default class Constrainautor {
  constructor(del: Delaunator<ArrayLike<number>>);
  /** Prosadí hranu mezi body p1 a p2; kříží-li jinou povinnou hranu nebo leží-li na ní bod, vyhodí chybu. */
  constrainOne(p1: number, p2: number): number;
}
