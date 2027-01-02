// Nový prázdný projekt: budova, podlaží 1.NP, knihovní materiály, výchozí typy stěn,
// nastavení zobrazení (Studie, Projekt) s kopiemi použitých šraf a pohled. Ukázková data jsou vymyšlená.
import { defaultSymbolCategories } from '../symbol/types.ts';
import { defaultRoomCategories } from '../room/category.ts';
import { coveringLibraryFor } from '../covering/library.ts';
import { newView3d } from '../view-3d/types.ts';
import { emptySectionData } from '../section/presets.ts';
import { ensureCompositions } from '../composition/store.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import { BASIC_MATERIALS, MATERIAL_LIBRARY_ID } from '../material/library.ts';
import type { Material } from '../material/types.ts';
import { defaultJoinPriorities } from '../join-priority/types.ts';
import { withHatchesFor } from '../hatch/project.ts';
import { createDefaultDisplay } from '../style/presets/create.ts';
import { withElectroDisplay } from '../electro/display.ts';
import { withFurnitureDisplay } from '../cabinet/furniture-display.ts';
import { withFinishLayer } from '../style/presets/finish-layer.ts';
import { withJointLayers } from '../style/presets/joint-layers.ts';
import { withLayerTree } from '../style/presets/layer-tree.ts';
import { withSetHalftone } from '../style/presets/set-halftone.ts';
import { withStyleSets } from '../style/sets.ts';
import type { Style } from '../style/types.ts';
import type { View } from '../view/types.ts';
import type { WallType } from '../wall/types.ts';
import { WALL_TYPE_LIBRARY, wallTypeFromLibrary } from '../wall-type/library.ts';
import { DEFAULT_CUT_HEIGHT } from '../wall/layers.ts';
import { SCHEMA_VERSION, type Model } from './types.ts';
import { defaultSchedules } from '../schedule/defaults.ts';
import { slabLibraryForProject } from '../slab/library.ts';
import { emptyElectroData } from '../electro/project.ts';
import { withRoofLibrary } from '../roof/project.ts';
import { withCeilingType } from '../slab-roof/library.ts';
import { withBeamLibrary } from '../beam/project.ts';
import { withSteelLibrary } from '../beam/migrate-v50.ts';

const byId = <T extends { id: Id }>(items: T[]): Record<Id, T> =>
  Object.fromEntries(items.map((i) => [i.id, i]));

function materials(newId: IdGenerator): Material[] {
  return BASIC_MATERIALS.map(({ key, ...m }) => ({
    ...m,
    id: newId(),
    source: { libraryId: MATERIAL_LIBRARY_ID, itemId: key, version: 1 },
  }));
}

/** Výchozí typy = kopie celé knihovny typů s odkazem na původ (základ 21). */
function wallTypes(mats: Material[], newId: IdGenerator): WallType[] {
  const byKey = (key: string) => mats.find((m) => m.source?.itemId === key)?.id ?? '';
  return WALL_TYPE_LIBRARY.map((item, i) => ({
    ...wallTypeFromLibrary(item, byKey, newId),
    mark: `S${i + 1}`,
  }));
}

/**
 * Projekt před doplněním knihoven střech a trámů (ty se doplní, jen když v projektu ještě nejsou). Všechno ostatní
 * musí mít nový projekt od začátku: zapomenuté pole modelu ohlásí překladač (fronta 01-13).
 */
export type ProjectWithoutLibraries = Omit<Model, 'roofTypes' | 'beamTypes'>;

export function createEmptyProject(newId: IdGenerator, name = 'Nový projekt'): Model {
  const m = emptyProject(newId, name);
  // Bez výchozího podbití: kreslí se jen vrstvy skladby (fronta-pripominek PR1209-2).
  const roofs = withCeilingType(
    withRoofLibrary({
      ...m,
      display: withFurnitureDisplay(withStyleSets(withElectroDisplay(m.display))),
    }),
  );
  const full = withSteelLibrary(withBeamLibrary(roofs)) as ProjectWithoutLibraries &
    Pick<Model, 'roofTypes' | 'beamTypes'>;
  // Strom vrstev až nakonec: podkategorie potřebují všechny kořeny (i Krov z knihovny trámů).
  // Šedá sad Elektro a Nábytek až po stromu (Anotace, Značky řezů – H1b).
  return ensureCompositions({
    ...full,
    display: withSetHalftone(withJointLayers(withFinishLayer(withLayerTree(full.display)))),
  });
}

function emptyProject(newId: IdGenerator, name: string): ProjectWithoutLibraries {
  const buildingId = newId();
  const storeyId = newId();
  const mats = materials(newId);
  const covering = coveringLibraryFor(byId(mats));
  const display = withHatchesFor(createDefaultDisplay(newId), Object.values(covering.materials));
  const slabs = slabLibraryForProject(mats, newId);
  const study = Object.values(display.styles)[0];
  if (!study) throw new Error('Chybí výchozí styl');
  const view = firstView(newId(), storeyId, study);
  return {
    schemaVersion: SCHEMA_VERSION,
    project: { id: newId(), name, georef: { sjtskY: 0, sjtskX: 0, rotationDeg: 0, elevationBpv: 0 } },
    buildings: { [buildingId]: { id: buildingId, name: 'Budova' } },
    storeys: { [storeyId]: { id: storeyId, name: '1.NP', buildingId, elevation: 0, height: 3000 } },
    materials: covering.materials,
    joinPriorities: defaultJoinPriorities(),
    wallTypes: byId(wallTypes(mats, newId)),
    slabTypes: byId(slabs.map((s) => s.type)),
    compositions: byId(slabs.map((s) => s.composition)),
    elements: {},
    openings: {},
    slabOpenings: {},
    drains: {},
    rooms: {},
    roomCategories: defaultRoomCategories(),
    coveringTypes: covering.types,
    relations: {},
    dimensions: {},
    variantSets: {},
    display,
    views: { [view.id]: view },
    schedules: defaultSchedules(),
    wallTags: {},
    ...emptyParts(),
    // Id 3D pohledu se bere až na konci, ostatní id se neposunou.
    views3d: defaultViews3d(newId(), study.id),
  };
}

/** Půdorys 1.NP ve výchozím stylu. */
const firstView = (id: Id, storeyId: Id, study: Style): View => ({
  id,
  name: `1.NP – ${study.name}`,
  storeyId,
  crop: null,
  scale: study.defaultScale,
  styleId: study.id,
  local: {},
  activeAnnotationLayerId: null,
  cutPlane: DEFAULT_CUT_HEIGHT,
  elementOverrides: {},
  saved: false,
  phaseFilterId: null,
});

/** Výchozí 3D pohled (jako {3D} v Revitu). */
function defaultViews3d(id: Id, styleId: Id): Model['views3d'] {
  const view3d = newView3d(id, '3D', styleId);
  return { [view3d.id]: view3d };
}

/** Prázdné části nového projektu (řezy, elektro, seznamy prvků a typů). */
const emptyParts = () => ({
  windowTypes: {},
  roofFrames: {},
  dormers: {},
  dormerTypes: {},
  groups: {},
  groupTypes: {},
  stairs: {},
  stairTypes: {},
  stairRules: {},
  railings: {},
  railingTypes: {},
  railingRules: {},
  cabinets: {},
  cabinetTypes: {},
  furnitureAssemblies: {},
  items: {},
  itemTypes: {},
  itemTemplates: {},
  worktops: {},
  footings: {},
  footingTypes: {},
  ceilings: {},
  beamBoxes: {},
  ceilingTypes: {},
  ceilingEdgeTypes: {},
  ceilingPresets: {},
  tableStyles: {},
  atypLibrary: {},
  atypCategories: {},
  drainTypes: {},
  drafts: {},
  sheets: {},
  sheetFolders: {},
  viewFolders: {},
  pieceDrawings: {},
  titleBlocks: {},
  blocks: {},
  symbols: {},
  symbolCategories: defaultSymbolCategories(),
  profiles: {},
  frontStyles: {},
  assets: {},
  ...emptySectionData(),
  ...emptyElectroData(),
});
