// Velikost 3D pohledu na papíře (axonometrie má měřítko, perspektiva šířku obrazu v mm) a co z něj výkres nekreslí.
import { showsTileJoints3d } from '../covering/draw-joints.ts';
import type { Model } from '../model/types.ts';
import { exactCut } from '../solids-3d/clip-plane.ts';
import { showsSurfacePatterns3d } from '../surface-pattern/element-3d.ts';
import { DEFAULT_PAPER_WIDTH, DEFAULT_SCALE_3D } from '../view-3d/camera.ts';
import type { RenderMode3d, View3d } from '../view-3d/types.ts';

/** Měřítko kresby; perspektiva je rovnou v mm papíru. */
export const paperScale = (v: View3d): number =>
  v.projection === 'perspective' ? 1 : (v.scale ?? DEFAULT_SCALE_3D);
export const paperWidthOf = (v: View3d): number => v.paperWidth ?? DEFAULT_PAPER_WIDTH;

/** Co se píše místo měřítka u perspektivy. */
export const PERSPECTIVE_LABEL = 'perspektiva';

const NOT_DRAWN: Partial<Record<RenderMode3d, string>> = {
  sketch: 'Skica',
  wireframe: 'Čárový',
};

/** Režim, který výkres neumí, kreslí se jako Skryté hrany; vrátí jeho název, jinak null. */
export const drawnAsHiddenLines = (v: View3d): string | null => NOT_DRAWN[v.renderMode] ?? null;

/** Co z nastavení pohledu výkres nekreslí (věty do panelu kresby). */
export function notOnSheet(m: Model, v: View3d): string[] {
  const mode = drawnAsHiddenLines(v);
  const surfaces = showsTileJoints3d(m, v) || showsSurfacePatterns3d(m, v);
  return [
    ...(mode ? [`Režim ${mode} výkres neumí, kreslí se jako Skryté hrany.`] : []),
    ...(v.sun.shadows ? ['Stíny se na výkrese nekreslí.'] : []),
    ...(surfaces ? ['Spáry obkladů a šrafy povrchů se na výkrese nekreslí.'] : []),
    ...(v.cutPlane && !exactCut(v.cutPlane) ? ['Šikmá rovina řezu se na výkrese nekreslí.'] : []),
  ];
}
