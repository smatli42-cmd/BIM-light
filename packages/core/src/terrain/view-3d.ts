// Terén ve 3D pohledu: co z něj pohled ukáže (vrstva, skrytí, okolí, ořez) a jakými barvami. Projekt bez terénu
// = null, okno pak nekreslí nic navíc.
import { storedSetHidden } from '../view/set-hidden.ts';
import { categoryState } from '../view/effective.ts';
import type { Model } from '../model/types.ts';
import { exactCut } from '../solids-3d/clip-plane.ts';
import { sameData } from '../solids-3d/same-data.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { TERRAIN_VIEW, type TerrainView3d, type View3d } from '../view-3d/types.ts';
import type { GraphicView } from '../view/types.ts';
import { vec } from '../geometry/index.ts';
import { TERRAIN_COLORS } from './colors.ts';
import { houseShape } from './house-place.ts';
import { boxPlanes, type HalfPlane } from './region.ts';
import { terrainShape, type ShapeInput, type TerrainShape } from './surface-3d.ts';
import type { Site, Terrain } from './types.ts';

export { TERRAIN_COLORS } from './colors.ts';

/** Vrstevnice po 0,5 m, každá pátá silná (navrh-teren 3.4). */
const INTERVAL = { step: 500, major: 5 } as const;

export interface TerrainColors {
  readonly surface: string;
  readonly soil: string;
  readonly contour: string;
  readonly parcel: string;
  readonly opacity: number;
}

export const terrainOptions = (v: View3d): TerrainView3d => ({ ...TERRAIN_VIEW, ...v.terrain });

export const terrainFacts = (t: Terrain): ElementFacts => ({
  id: t.id,
  category: 'terrain',
  discipline: 'architecture',
  status: t.status,
  variant: 'main',
  typeId: '',
  materialIds: [],
});

/** Je terén v pohledu vidět? (vrstva, pravidla, skryté prvky, dočasné skrytí a izolace) */
export function terrainShown(m: Model, v: GraphicView): boolean {
  const t = m.site?.terrain;
  // Výkres kusu nábytku ukazuje jen kus.
  if (!t || v.piece) return false;
  if (!categoryState(m.display, v, 'terrain').visible || v.hiddenElements?.includes(t.id)) return false;
  if (storedSetHidden(m, v.styleId).includes(t.id)) return false;
  const temp = v.temporary;
  if (temp && temp.elementIds.includes(t.id) !== (temp.mode === 'isolate')) return false;
  return resolveGraphics(m.display, v, terrainFacts(t)).effect.visible;
}

export function terrainColors(m: Model, v: View3d, photo: boolean): TerrainColors {
  const t = m.site?.terrain;
  const effect = t && resolveGraphics(m.display, v, terrainFacts(t)).effect;
  return {
    surface: effect?.surfaceColor ?? TERRAIN_COLORS.surface,
    soil: TERRAIN_COLORS.soil,
    contour: photo ? TERRAIN_COLORS.contourOnPhoto : TERRAIN_COLORS.contour,
    parcel: TERRAIN_COLORS.parcel,
    opacity: 1 - (effect?.surfaceTransparency ?? 0) / 100,
  };
}

/** Roviny a výšky, ve kterých se terén kreslí. */
function limits(m: Model, v: View3d): Pick<ShapeInput, 'planes' | 'zMin' | 'zMax'> {
  const { around } = terrainOptions(v);
  const { box } = houseShape(m);
  const planes: HalfPlane[] = [];
  let [zMin, zMax] = [-Infinity, Infinity];
  if (around !== null && box) {
    const d = around * 1000;
    planes.push(...boxPlanes({ x0: box.x0 - d, y0: box.y0 - d, x1: box.x1 + d, y1: box.y1 + d }));
  }
  const b = v.sectionBox;
  if (b) {
    planes.push(...boxPlanes({ x0: b.min.x, y0: b.min.y, x1: b.max.x, y1: b.max.y }));
    [zMin, zMax] = [b.min.z, b.max.z];
  }
  const cut = v.cutPlane;
  // Šikmou rovinu ořízne až obraz, stejně jako u stavby.
  if (cut && exactCut(cut)) {
    const { origin: o, normal: n } = cut;
    if (Math.abs(n.z) < 0.001) planes.push({ at: vec(o.x, o.y), n: vec(n.x, n.y) });
    else if (n.z > 0) zMin = Math.max(zMin, o.z);
    else zMax = Math.min(zMax, o.z);
  }
  return { planes, zMin, zMax };
}

/** Tvar terénu pohledu; stejné vstupy = tentýž objekt, změna kamery nebo prvku mimo stavbu nic nepočítá. */
export class TerrainScene {
  private key: unknown = null;
  private site: Site | null = null;
  private last: TerrainShape | null = null;

  of(m: Model, v: View3d): TerrainShape | null {
    const site = m.site;
    if (!site?.terrain || !terrainShown(m, v)) return null;
    const { places } = houseShape(m);
    // Obrys domu se porovnává obsahem: po každé změně prvku vznikne nový seznam, i když dům stojí.
    const input = { georef: m.project.georef, places, ...limits(m, v) };
    if (this.last && site === this.site && sameData(this.key, input)) return this.last;
    [this.site, this.key] = [site, input];
    return (this.last = terrainShape({
      ...input,
      site,
      interval: INTERVAL.step,
      major: INTERVAL.major,
    }));
  }
}
