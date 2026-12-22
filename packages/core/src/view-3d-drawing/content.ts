// Co 3D pohled na výkrese ukazuje: tatáž tělesa a povrchy jako 3D okno (podlaží, vrstvy, filtr rekonstrukce, pravidla,
// skryté prvky, ořez, řez). Scéna každého pohledu si pamatuje tělesa po prvcích, po změně modelu se počítají jen
// dotčené. Tělesa jdou do kresby jako seznam, takže je půjde před výpočtem posunout (pozdější rozložený pohled).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boxPlanes } from '../solids-3d/clip-mesh.ts';
import { cutTriangles, exactCut } from '../solids-3d/clip-plane.ts';
import { clipTriangles } from '../solids-3d/clip-triangles.ts';
import { ClippedSolids } from '../solids-3d/clipped-solids.ts';
import { solidsBounds } from '../solids-3d/clip.ts';
import { SolidScene } from '../solids-3d/scene-solids.ts';
import { sheetFilter } from '../solids-3d/sheet-filter.ts';
import type { Solid } from '../solids-3d/solids.ts';
import { paintedFaceSheets } from '../solids-3d/surface-colors-3d.ts';
import { roomSheets, wanted, type Sheet } from '../solids-3d/surface-sheets.ts';
import { fitCamera, FIT_FROM, type Camera3d } from '../view-3d/camera.ts';
import type { Box3, CutPlane3d, View3d } from '../view-3d/types.ts';

/** Kolik pohledů si drží svou scénu. */
const SCENES = 4;

class ViewScene {
  private readonly scene = new SolidScene();
  private readonly clipped = new ClippedSolids();

  solids(m: Model, v: View3d): readonly Solid[] {
    const storeys = v.storeyIds ? new Set(v.storeyIds) : null;
    const raw = this.scene.solids(m, v, { storeys, openCabinets: !!v.openCabinets });
    return this.clipped.of(m, v, raw);
  }
}

const scenes = new Map<Id, ViewScene>();

/** Tělesa pohledu po ořezu a řezu. */
export function viewSolids(m: Model, v: View3d): readonly Solid[] {
  const scene = scenes.get(v.id) ?? new ViewScene();
  scenes.delete(v.id);
  scenes.set(v.id, scene);
  for (const id of scenes.keys()) if (scenes.size > SCENES) scenes.delete(id);
  return scene.solids(m, v);
}

/** Roviny řezu a ořezu pohledu – plochy těles v nich jsou řezné. */
export const viewPlanes = (v: View3d): readonly CutPlane3d[] => [
  ...(v.sectionBox ? boxPlanes(v.sectionBox) : []),
  ...(v.cutPlane && exactCut(v.cutPlane) ? [v.cutPlane] : []),
];

/** Povrchy místností a přetřené plochy (režim Materiály), oříznuté jako tělesa. */
export function viewSurfaces(m: Model, v: View3d, solids: readonly Solid[]): readonly Sheet[] {
  const filter = sheetFilter(m, v, null);
  const cut = v.cutPlane && exactCut(v.cutPlane) ? v.cutPlane : null;
  const clip = (s: Sheet): Sheet => {
    const inBox = v.sectionBox ? clipTriangles(s.positions, v.sectionBox) : s.positions;
    return { ...s, positions: cut ? cutTriangles(inBox, cut) : inBox };
  };
  const rooms = Object.values(m.rooms)
    .flatMap((r) => roomSheets(m, v, r))
    .filter((x) => wanted(x, filter))
    .map((x) => clip(x.sheet));
  const built = solids.filter((s) => m.elements[s.elementId]);
  return [...rooms, ...paintedFaceSheets(m, built)].filter((s) => s.positions.length > 0);
}

const EMPTY: Box3 = { min: { x: 0, y: 0, z: 0 }, max: { x: 10000, y: 10000, z: 3000 } };

/** Kvádr kolem všeho, co pohled ukazuje; prázdný pohled = 10 × 10 × 3 m od počátku. */
export const viewBounds = (m: Model, v: View3d): Box3 => solidsBounds(viewSolids(m, v)) ?? EMPTY;

/** Kamera pohledu: uložená, jinak výchozí směr na celý obsah (jako Přiblížit vše ve 3D okně). */
export const cameraOf = (m: Model, v: View3d): Camera3d =>
  v.camera ?? fitCamera(viewBounds(m, v), FIT_FROM, v.projection);
