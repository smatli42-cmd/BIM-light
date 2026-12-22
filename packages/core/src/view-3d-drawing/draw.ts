// Kresba uloženého 3D pohledu pro výkres (akceptační list „3D pohled na výkrese“): čáry a jednobarevné plochy v obecných
// primitivech, takže je list, SVG i pozdější PDF kreslí jako každý jiný pohled. Axonometrie je v mm modelu (počátek =
// cíl kamery) a má měřítko; perspektiva je v mm papíru (počátek = střed obrazu).
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import {
  lineChains,
  lineField,
  projectorOf,
  soupBox,
  visibleRegions,
  type Chain,
  type LineBody,
  type LineScene,
  type VisibleRegion,
} from '../hidden-lines/index.ts';
import type { Id } from '../ids/index.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { itemOf } from '../rules/items.ts';
import type { Solid } from '../solids-3d/solids.ts';
import type { Sheet } from '../solids-3d/surface-sheets.ts';
import type { View3d } from '../view-3d/types.ts';
import { cameraOf, viewPlanes, viewSurfaces, viewSolids } from './content.ts';
import { cutFill, looks, seenThrough } from './look.ts';
import { paperScale, paperWidthOf } from './paper.ts';
import { slabMesh } from './slab-mesh.ts';

const meshes = new WeakMap<Solid, readonly number[]>();

/** Trojúhelníky tělesa: pásy vytažené do výšky a obecná síť dohromady. */
function meshOf(s: Solid): readonly number[] {
  if (!s.slabs.length && s.mesh) return s.mesh;
  const old = meshes.get(s);
  if (old) return old;
  const mesh = [...s.slabs.flatMap(slabMesh), ...(s.mesh ?? [])];
  meshes.set(s, mesh);
  return mesh;
}

/** Nábytek má hrany vybrané v jádře (dílce skříně, obrys sítě); u stavby je dají zlomy ploch. */
const CURATED: ReadonlySet<string> = new Set(['cabinet', 'item']);

function solidBody(m: Model, s: Solid): LineBody {
  const kind = itemOf(m, s.elementId)?.kind ?? '';
  const curated = CURATED.has(kind);
  return {
    mesh: meshOf(s),
    edges: (curated && s.edges) || [],
    group: `${s.materialId ?? ''}|${s.color}`,
    owner: s.elementId,
    keepEdges: curated,
    clear: s.opacity < 1,
    ...(s.rounded && { rounded: s.rounded }),
    ...(s.buried && { buried: s.buried }),
  };
}

/** Trám ve vrstvě (krokev v izolaci, v líci okapu) s ní leží v jedné rovině; přednost má dřívější těleso. */
function beamsFirst(m: Model, solids: readonly Solid[]): readonly Solid[] {
  const beam = (s: Solid) => m.elements[s.elementId]?.category === 'beam';
  return [...solids.filter(beam), ...solids.filter((s) => !beam(s))];
}

const sheetBody = (s: Sheet): LineBody => ({
  mesh: s.positions,
  edges: [],
  group: s.color,
  owner: s.roomId,
  sheet: true,
});

/** Barvy ploch: řez vždy, pohledové plochy jen v režimu Materiály. */
function fills(m: Model, v: View3d, solids: readonly Solid[], sheets: readonly Sheet[], look: Look) {
  const colored = v.renderMode === 'materials';
  const at = (i: number) => solids[i] ?? (sheets[i - solids.length] as Sheet);
  const fillOf = (i: number, cut: boolean): string | null => {
    const s = solids[i];
    if (cut && s) return cutFill(m, s, look(s.elementId).effect);
    return colored ? at(i).color : null;
  };
  const through = (i: number, under: string | null) =>
    colored ? seenThrough(at(i).color, at(i).opacity, under) : under;
  return { fillOf, through };
}

type Look = ReturnType<typeof looks>;
const ORDER = ['layer', 'inner', 'outline', 'cut'] as const;
const ROLE = { layer: 'vrstva', inner: 'hrana', outline: 'obrys', cut: 'obrys řezu' } as const;

/** Plochy zespodu, na nich čáry od nejslabších. */
function primitives(
  regions: readonly VisibleRegion[],
  chains: readonly Chain[],
  { idOf, look, surfaces }: { idOf: (body: number) => Id; look: Look; surfaces: number },
): Primitive[] {
  const areas = regions.map((r): Primitive => ({
    kind: 'fill',
    polygon: r.points,
    color: r.key,
    transparency: 0,
    // Povrch místnosti nebo přetření leží v seznamu těles až za tělesy.
    source: {
      elementId: idOf(r.body),
      role: r.cut ? 'výplň řezu' : r.body < surfaces ? 'pohledová plocha' : 'povrch',
    },
  }));
  const lines = ORDER.flatMap((cls) =>
    chains
      .filter((c) => c.cls === cls)
      .map((c): Primitive => ({
        kind: 'line',
        points: c.points,
        closed: c.closed,
        stroke: look(idOf(c.body)).strokes[cls],
        source: { elementId: idOf(c.body), role: ROLE[cls] },
      })),
  );
  return [...areas, ...lines];
}

/** Kresba 3D pohledu; prázdný pohled = kresba bez čar. */
export function drawView3d(m: Model, v: View3d): Drawing {
  countWork('drawView3d');
  const solids = beamsFirst(m, viewSolids(m, v));
  const sheets = v.renderMode === 'materials' ? viewSurfaces(m, v, solids) : [];
  const look = looks(m, v);
  const projector = projectorOf(cameraOf(m, v), v.projection, paperWidthOf(v));
  const scale = paperScale(v);
  const scene: LineScene = {
    bodies: [...solids.map((s) => solidBody(m, s)), ...sheets.map(sheetBody)],
    projector,
    unit: scale,
    planes: viewPlanes(v),
    ...fills(m, v, solids, sheets, look),
  };
  const idOf = (i: number): Id => solids[i]?.elementId ?? (sheets[i - solids.length]?.roomId as Id);
  const field = lineField(scene);
  if (!field.soup.count) return { scale, primitives: [], skipped: [] };
  const style = (c: { body: number; cls: Chain['cls'] }) => {
    const { pen, color, lineType } = look(idOf(c.body)).strokes[c.cls];
    return `${pen}|${color}|${lineType}`;
  };
  const chains = lineChains(scene, style, field);
  const filled = sheets.length > 0 || v.renderMode === 'materials' || scene.planes.length > 0;
  const box = projector.frame ?? soupBox(field.soup);
  const regions = filled ? visibleRegions(field, scene, box, chains) : [];
  return {
    scale,
    primitives: primitives(regions, chains, { idOf, look, surfaces: solids.length }),
    skipped: [],
  };
}
