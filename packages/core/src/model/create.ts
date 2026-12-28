// Nový prázdný projekt: budova, podlaží 1.NP, knihovní materiály, výchozí typy stěn,
// nastavení zobrazení (Studie, Projekt) s kopiemi použitých šraf a pohled. Ukázková data jsou vymyšlená.
import { defaultSymbolCategories } from '../symbol/types.ts';
import { withCabinets } from '../cabinet/project.ts';
import { withItems } from '../item/project.ts';
import { withWorktops } from '../worktop/project.ts';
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
import { withRoofFrames } from '../roof-frame/project.ts';
import { withGroups } from '../group/project.ts';
import { withDormers } from '../dormer/project.ts';
import { withStairs } from '../stair/project.ts';
import { withRailings } from '../railing/project.ts';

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

/** Model bez 3D pohledu a dat řezů (ta se doplní na konci, aby se id ostatních položek neposunula). */
type BaseModel = Omit<
  Model,
  | 'views3d'
  | 'windowTypes'
  | 'roofTypes'
  | 'beamTypes'
  | 'roofFrames'
  | 'dormers'
  | 'dormerTypes'
  | 'stairs'
  | 'stairTypes'
  | 'stairRules'
  | 'railings'
  | 'railingTypes'
  | 'railingRules'
  | 'cabinets'
  | 'cabinetTypes'
  | 'items'
  | 'itemTypes'
  | 'itemTemplates'
  | 'worktops'
  | 'footings'
  | 'footingTypes'
  | 'ceilings'
  | 'ceilingTypes'
  | 'ceilingEdgeTypes'
  | 'ceilingPresets'
  | 'atypLibrary'
  | 'atypCategories'
  | 'furnitureAssemblies'
  | 'drainTypes'
  | 'groups'
  | 'groupTypes'
  | 'drafts'
  | 'sheets'
  | 'sheetFolders'
  | 'viewFolders'
  | 'pieceDrawings'
  | 'titleBlocks'
  | 'blocks'
  | 'symbols'
  | 'symbolCategories'
  | 'profiles'
  | 'frontStyles'
  | 'assets'
  | keyof ReturnType<typeof emptySectionData>
  | keyof ReturnType<typeof emptyElectroData>
>;

export function createEmptyProject(newId: IdGenerator, name = 'Nový projekt'): Model {
  const m = emptyProject(newId, name);
  const full = withWorktops(
    withItems(
      withCabinets(
        withRailings(
          withStairs(
            withDormers(
              withGroups(
                withRoofFrames(
                  withSteelLibrary(
                    withBeamLibrary(
                      withCeilingType(
                        // Bez výchozího podbití: kreslí se jen vrstvy skladby (fronta-pripominek PR1209-2).
                        withRoofLibrary({
                          ...m,
                          display: withFurnitureDisplay(withStyleSets(withElectroDisplay(m.display))),
                        }),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  // Strom vrstev až nakonec: podkategorie potřebují všechny kořeny (i Krov z knihovny trámů).
  const m2 = full as unknown as Model;
  // Šedá sad Elektro a Nábytek až po stromu (Anotace, Značky řezů – H1b).
  return ensureCompositions({
    ...m2,
    itemTemplates: {},
    furnitureAssemblies: {},
    footings: {},
    footingTypes: {},
    ceilings: {},
    ceilingTypes: {},
    ceilingEdgeTypes: {},
    ceilingPresets: {},
    atypLibrary: {},
    atypCategories: {},
    display: withSetHalftone(withJointLayers(withFinishLayer(withLayerTree(m2.display)))),
  });
}

/** Projekt bez knihoven střech a trámů (doplní se na konci, id ostatních položek se neposunou). */
type CoreProject = Omit<
  Model,
  | 'roofTypes'
  | 'beamTypes'
  | 'roofFrames'
  | 'dormers'
  | 'dormerTypes'
  | 'groups'
  | 'groupTypes'
  | 'stairs'
  | 'stairTypes'
  | 'stairRules'
  | 'railings'
  | 'railingTypes'
  | 'railingRules'
  | 'cabinets'
  | 'cabinetTypes'
  | 'items'
  | 'itemTypes'
  | 'itemTemplates'
  | 'worktops'
  | 'footings'
  | 'footingTypes'
  | 'ceilings'
  | 'ceilingTypes'
  | 'ceilingEdgeTypes'
  | 'ceilingPresets'
  | 'atypLibrary'
  | 'atypCategories'
  | 'furnitureAssemblies'
>;

function emptyProject(newId: IdGenerator, name: string): CoreProject {
  const buildingId = newId();
  const storeyId = newId();
  const mats = materials(newId);
  const covering = coveringLibraryFor(byId(mats));
  const display = withHatchesFor(createDefaultDisplay(newId), Object.values(covering.materials));
  const slabs = slabLibraryForProject(mats, newId);
  const study = Object.values(display.styles)[0];
  if (!study) throw new Error('Chybí výchozí styl');
  const view: View = {
    id: newId(),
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
  };
  const model: BaseModel = {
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
  };
  // Výchozí 3D pohled (jako {3D} v Revitu); id se bere až na konci, ostatní id se neposunou.
  const view3d = newView3d(newId(), '3D', study.id);
  return { ...model, ...emptyParts(), views3d: { [view3d.id]: view3d } };
}

/** Prázdné části nového projektu (řezy, elektro, typy oken a dveří, typy vpustí). */
const emptyParts = () => ({
  windowTypes: {},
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
