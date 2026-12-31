// Kresba dřevěných prvků krovu podle české výkresové praxe (ČSN 01 3420, ČSN EN ISO 4157; podrobně a se
// zdroji v docs/STAV-krov.md): příčný řez dřevem (rovina řezu skoro kolmo k ose – sloupek v půdorysu,
// krokev v příčném řezu kolmém na ni) = obrys s úhlopříčkami, v jemné podrobnosti šrafa dřeva; podélný řez
// (rovina podél osy – krokev proříznutá ve své rovině) úhlopříčky nemá, jen šrafu (od střední podrobnosti).
// V pohledu shora (půdorys krovu) vodorovné prvky (pozednice, vaznice, kleštiny) silnější čarou, šikmé
// (krokve, pásky, nárožní) tenčí. Co se při které podrobnosti kreslí, je v katalogu (`beam.*`, draw-items.ts).
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Material } from '../material/types.ts';
import { simplePieces } from '../section/pieces.ts';
import { isSteelProfile } from './profile.ts';
import type { BeamType } from './types.ts';

/** Příčný řez: rovina řezu svírá s osou trámu víc než ~45° (|cos| úhlu os a normály > 0,7). */
export const isTransverse = (axis: Vec3, planeNormal: Vec3): boolean =>
  Math.abs(axis.x * planeNormal.x + axis.y * planeNormal.y + axis.z * planeNormal.z) > 0.7;

/**
 * Má trám v řezu a sloup v půdorysu vlastní značku příčného řezu? Kříž patří jen dřevu a vyčernění ocelovému profilu; plný průřez
 * z betonu, oceli nebo jiného materiálu se kreslí šrafou a výplní materiálu jako ostatní konstrukce.
 */
export const hasCrossMark = (type: BeamType | undefined, material: Material | undefined): boolean =>
  isSteelProfile(type?.profile) || material?.category === 'Dřevo';

/** Vyčernění průřezu oceli (K3, ČSN 01 3420: průřezy kovů malé tloušťky se vyčerní; plocha s dírou – jekl – rozložená na kusy bez děr). */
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
