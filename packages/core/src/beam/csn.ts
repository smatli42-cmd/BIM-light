// Kresba dřevěných prvků krovu podle české výkresové praxe (ČSN 01 3420, ČSN EN ISO 4157; podrobně a se
// zdroji v docs/STAV-krov.md): příčný řez dřevem (rovina řezu skoro kolmo k ose – sloupek v půdorysu,
// krokev v příčném řezu kolmém na ni) = obrys s úhlopříčkami, v jemné podrobnosti šrafa dřeva; podélný řez
// (rovina podél osy – krokev proříznutá ve své rovině) úhlopříčky nemá, jen šrafu (od střední podrobnosti).
// V pohledu shora (půdorys krovu) vodorovné prvky (pozednice, vaznice, kleštiny) silnější čarou, šikmé
// (krokve, pásky, nárožní) tenčí. Pera jen z funkce grafiky (pohledové / tenké pero kategorie).
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { simplePieces } from '../section/pieces.ts';
import type { Detail } from '../style/types.ts';

/** Příčný řez: rovina řezu svírá s osou trámu víc než ~45° (|cos| úhlu os a normály > 0,7). */
export const isTransverse = (axis: Vec3, planeNormal: Vec3): boolean =>
  Math.abs(axis.x * planeNormal.x + axis.y * planeNormal.y + axis.z * planeNormal.z) > 0.7;

/** Jak se kreslí řezaná plocha dřeva v dané podrobnosti. */
export function timberCutLook(detail: Detail, transverse: boolean): { cross: boolean; hatch: boolean } {
  if (transverse) return { cross: detail !== 'fine', hatch: detail === 'fine' };
  return { cross: false, hatch: detail !== 'coarse' };
}

/**
 * Ocelový profil v řezu (K3, ČSN 01 3420: průřezy kovů malé tloušťky se vyčerní): v hrubé a střední
 * podrobnosti plná výplň barvou čar, v jemné šrafa materiálu (Kovy).
 */
export const steelCutLook = (detail: Detail): { fill: boolean; hatch: boolean } => ({
  fill: detail !== 'fine',
  hatch: detail === 'fine',
});

/** Výplň řezu oceli (plocha s dírou – jekl – rozložená na kusy bez děr). */
export function steelFill(sh: PlanePolygon, color: string, elementId: string): Primitive[] {
  return simplePieces(sh).map((polygon) => ({
    kind: 'fill',
    polygon,
    color,
    transparency: 0,
    source: { elementId, role: 'ocel v řezu' },
  }));
}

/** Vodorovný prvek (sklon osy do 5°) – v pohledu shora silnější čára než šikmý. */
export const isLevelMember = (axis: Vec3): boolean => Math.abs(axis.z) < Math.sin((5 * Math.PI) / 180);
