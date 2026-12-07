// Řez A / Řez B ve 3D okně (Revit „Orient to View“ řezu, Archicad „Zobrazit ve 3D“ z řezu): rovina řezu
// 3D pohledu se vezme z čáry řezu (první úsek, zůstane část ve směru pohledu – section/frame.ts). Rovina se
// uloží jako běžná rovina 3D řezu, takže úchyt ji dál posouvá; který řez to je, se pozná porovnáním roviny
// (posunutý řez nebo tažená rovina = už žádný řez, volba v rozbalovači přejde na ruční).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sectionCutPlane3d } from '../section/frame.ts';
import type { CutPlane3d, View3d } from './types.ts';

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

/** Stejná rovina (bod do 1 mm od roviny, směr do 1e-6)? */
export function samePlane(a: CutPlane3d, b: CutPlane3d): boolean {
  const n = a.normal;
  if (!near(n.x, b.normal.x, 1e-6) || !near(n.y, b.normal.y, 1e-6) || !near(n.z, b.normal.z, 1e-6))
    return false;
  const d =
    (b.origin.x - a.origin.x) * n.x + (b.origin.y - a.origin.y) * n.y + (b.origin.z - a.origin.z) * n.z;
  return Math.abs(d) <= 1;
}

/** Řezy (ne pohledy – fasáda nic neřeže), které jde použít jako rovinu 3D řezu, seřazené podle označení. */
export const cuttableSections = (model: Model) =>
  Object.values(model.sections)
    .filter((s) => s.kind === 'section')
    .sort((a, b) => a.mark.localeCompare(b.mark, 'cs', { numeric: true }));

/** Řez, jehož rovinou je 3D pohled právě oříznutý; null = bez řezu nebo ruční rovina. */
export function view3dCutSectionId(model: Model, v: Pick<View3d, 'cutPlane'>): Id | null {
  const p = v.cutPlane;
  if (!p) return null;
  return cuttableSections(model).find((s) => samePlane(p, sectionCutPlane3d(s)))?.id ?? null;
}
