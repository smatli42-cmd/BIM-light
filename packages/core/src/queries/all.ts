// Všechny dotazy jádra (čtení modelu pro AI). Nový dotaz = nový soubor + řádek zde.
import { SITE_PLAN_QUERIES } from './site-plan.ts';
import { TERRAIN_QUERIES } from './terrain.ts';
import { titleBlockFields, titleBlockList } from './title-block.ts';
import { blockGet, blockList } from './blocks.ts';
import { symbolLibraryList, symbolList } from './symbols.ts';
import { dxfInspect } from './dxf.ts';
import { profileList } from './profiles.ts';
import { frontStyleList } from './front-styles.ts';
import { annotationLayerList } from './annotation-layers.ts';
import { wallRoofTop } from './wall-roof.ts';
import { draftList, draftMeasure } from './drafts.ts';
import { inputShapes } from './input-shapes.ts';
import { lineTypeList } from './line-types.ts';
import { groupList, groupMembersQuery, groupOfQuery, selectionWholeKindQuery } from './groups.ts';
import { view3dList } from './views-3d.ts';
import { dimensionList } from './dimensions.ts';
import { elementGraphics } from './element-graphics.ts';
import { elementInfoQuery } from './element-info.ts';
import { elementFind } from './find.ts';
import { selectionBox } from './selection-box.ts';
import { hatchList, materialLibrary, materialList } from './materials.ts';
import { materialPriorities } from './priorities.ts';
import { openingList } from './openings.ts';
import { openingRevealQuery } from './opening-reveal.ts';
import { windowList, windowTemplateList, windowTypeList } from './windows.ts';
import { roofWindowList } from './roof-windows.ts';
import { projectInfo, projectInfoStandard } from './project.ts';
import { pieceDrawingList } from './piece-drawings.ts';
import { sheetDrawings, sheetList } from './sheet.ts';
import { sheetExportPdf } from './sheet-export.ts';
import { sectionStoreyLevelsQuery, storeyList } from './storeys.ts';
import { planSnapPoint, traceReference } from './trace.ts';
import { viewInfo } from './views.ts';
import { layersTree } from './layers-tree.ts';
import { layerCombinationList } from './layer-combinations.ts';
import { viewFolderList } from './view-folders.ts';
import { viewDiffQuery, viewList } from './view-list.ts';
import { styleParts } from './style-parts.ts';
import { styleSummaryQuery } from './style-summary.ts';
import { displayCompare, displayItems } from './display-items.ts';
import { displayPreviewQuery } from './display-preview.ts';
import { viewTemporary } from './temporary.ts';
import { viewHidden } from './hidden.ts';
import { wallGet, wallList } from './walls.ts';
import { wallJoinStyles } from './wall-joins.ts';
import { wallFindSame } from './wall-same.ts';
import { modelCheck } from './check.ts';
import { modelIntegrity } from './integrity.ts';
import { drawingSkipped } from './drawing-skipped.ts';
import { wallPropertiesQuery } from './wall-properties.ts';
import { scheduleFields, scheduleList, scheduleTable } from './schedules.ts';
import { wallTagList } from './tags.ts';
import {
  sectionElementsQuery,
  sectionList,
  elevationAround,
  sectionPick,
  sectionPickBoxQuery,
  sectionPresetList,
} from './sections.ts';
import { sectionGripsQuery } from './section-grips.ts';
import {
  levelDimList,
  levelDimTargets,
  planLevelDimList,
  sectionDimList,
  sectionDimSides,
} from './level-dims.ts';
import { compositionTagList } from './composition-tags.ts';
import { typeThermal } from './type-thermal.ts';
import { compositionList } from './compositions.ts';
import { slabList, slabOpeningList, slabTypeList } from './slabs.ts';
import { drainTypeList, roofDrainageCheck, slabDrainage, slabTypeLibrary } from './flat-roof.ts';
import { wallCoping } from './parapet.ts';
import { slabEdges, wallSlabs } from './slab-edges.ts';
import { slabRoofJoins } from './slab-roof.ts';
import { roofOverhangQuery } from './roof-overhang.ts';
import { roofEdgesQuery } from './roof-edges.ts';
import { furnitureTempDimensions } from './furniture-dims.ts';
import { elementTempDimensions } from './element-dims.ts';
import { outlineTempDimensionList } from './outline-dims.ts';
import { wallTopChoicesQuery, wallTopSlab } from './wall-top.ts';
import { roomCategoryList, roomList } from './rooms.ts';
import { roomDaylightQuery } from './room-daylight.ts';
import { roomTagLeaders } from './room-leaders.ts';
import { wallTypeLibrary, wallTypeList } from './wall-types.ts';
import { coveringSurfaces, coveringTypeLibrary, coveringTypeList } from './coverings.ts';
import { coveringRoom } from './covering-room.ts';
import { coveringFinishCheck } from './covering-finish-check.ts';
import { coveringFaceZones } from './covering-face-zones.ts';
import { coveringDivision } from './covering-division.ts';
import { coveringOriginPoints } from './covering-origin-points.ts';
import { coveringJoints, coveringTiles } from './covering-tiles.ts';
import { roomElevationList, roomElevationViewports } from './room-elevations.ts';
import { electroList, electroPlaceAtQuery, electroTypeList } from './electro.ts';
import { electroLegendQuery } from './electro-legend.ts';
import { roofList, roofPlanes, roofTypeList } from './roofs.ts';
import { beamList, beamTypeList, sectionModelPoint, sectionSnapPoint, beamEndsQuery } from './beams.ts';
import { roofFrameList, roofFramePreview, roofFrameTrusses } from './roof-frames.ts';
import { dormerList, dormerTypeList } from './dormers.ts';
import { stairCheck, stairGet } from './stair-skeleton.ts';
import { stairContextQuery } from './stair-context.ts';
import { stairPropose } from './stair-propose.ts';
import { stairDrawing } from './stair-drawing.ts';
import { stairAssemblyLibrary, stairPartsQuery } from './stair-parts.ts';
import { drawingRender } from './drawing-render.ts';
import { projectSummary } from './project-summary.ts';
import { stairList, stairRulesList, stairSolve, stairTypeList } from './stairs.ts';
import { railingList, railingProfileList, railingRulesList, railingTypeList } from './railings.ts';
import { cabinetCheckQuery } from './cabinet-check.ts';
import { cabinetLegsQuery } from './cabinet-legs.ts';
import { cabinetFittingsQuery } from './cabinet-fittings.ts';
import { cabinetGraphicsQuery } from './cabinet-graphics.ts';
import { cabinetPartTemplates } from './cabinet-part-templates.ts';
import { cabinetKitQuery } from './cabinet-kit.ts';
import { cabinetTableQuery } from './cabinet-table.ts';
import { cabinetPartsQuery } from './cabinet-parts.ts';
import { cabinetBoardEdges } from './cabinet-board-edges.ts';
import { elementOutline2d } from './element-outline2d.ts';
import { cabinetBentBoards, cabinetSlats } from './cabinet-path-parts.ts';
import { furnitureList } from './furniture.ts';
import { furniturePlanCover } from './furniture-cover.ts';
import {
  cabinetAutoDimsQuery,
  cabinetList,
  cabinetGet,
  cabinetTypeList,
  furnitureCatalogQuery,
} from './cabinets.ts';
import { cabinetSpaces } from './cabinet-spaces.ts';
import { cabinetFronts } from './cabinet-fronts.ts';
import { cabinetDimsQuery } from './cabinet-dims.ts';
import { fixtureRoom } from './fixture-room.ts';
import { itemWallSpots } from './fixtures.ts';
import { itemList, itemSymbol, itemTemplates } from './items.ts';
import { itemFunctionsQuery } from './item-functions.ts';
import {
  itemTemplateEvaluate,
  itemTemplateFlex,
  itemTemplateGet,
  itemTemplateLanguage,
  itemTemplateUsage,
} from './item-templates.ts';
import { itemTemplateFlexMatrix, itemTemplatePlacements } from './item-template-edit.ts';
import { itemTemplateExport } from './item-template-file.ts';
import { itemUpholstery } from './item-upholstery.ts';
import { itemSchedule } from './item-schedule.ts';
import { applianceList } from './appliances.ts';
import { CEILING_QUERIES } from './ceilings.ts';
import { FOUNDATION_QUERIES } from './foundation.ts';
import { worktopList } from './worktops.ts';
import { assemblyList } from './assemblies.ts';
import { cutoutGapsQuery } from './cutout-gaps.ts';

import { sectionMoveVectorQuery, selectionGripsQuery } from './move-copy.ts';
import { clipboardInspect, clipboardPack } from './clipboard.ts';
import { atypLibraryEntry, atypLibraryList, atypLibraryManage, atypLibraryPack } from './atyp-library.ts';
import { ATYP_LIBRARY_LINK_QUERIES } from './atyp-library-link.ts';
import { templateInspect, templatePack } from './template.ts';
import { projectStandardsPreview, projectTemplateStatus, templateMerge } from './standards.ts';
import { elementExtendTarget, elementTrimTarget } from './extend-trim.ts';
import { APPEARANCE_QUERIES } from './appearances.ts';
import { LABEL_QUERIES } from './label-types.ts';
import { SURFACE_QUERIES } from './surfaces.ts';

export const CORE_QUERIES = [
  selectionGripsQuery,
  clipboardPack,
  clipboardInspect,
  atypLibraryPack,
  atypLibraryList,
  atypLibraryEntry,
  atypLibraryManage,
  ...ATYP_LIBRARY_LINK_QUERIES,
  templatePack,
  templateInspect,
  projectStandardsPreview,
  projectTemplateStatus,
  templateMerge,
  selectionBox,
  sectionMoveVectorQuery,
  viewTemporary,
  viewHidden,
  projectInfo,
  projectInfoStandard,
  sheetList,
  pieceDrawingList,
  sheetDrawings,
  sheetExportPdf,
  titleBlockList,
  titleBlockFields,
  blockList,
  annotationLayerList,
  blockGet,
  symbolList,
  symbolLibraryList,
  dxfInspect,
  profileList,
  frontStyleList,
  storeyList,
  traceReference,
  planSnapPoint,
  sectionStoreyLevelsQuery,
  electroList,
  electroTypeList,
  electroPlaceAtQuery,
  electroLegendQuery,
  wallList,
  wallJoinStyles,
  wallFindSame,
  modelCheck,
  modelIntegrity,
  drawingSkipped,
  wallGet,
  wallPropertiesQuery,
  openingList,
  openingRevealQuery,
  windowList,
  roofWindowList,
  windowTypeList,
  windowTemplateList,
  slabList,
  slabDrainage,
  roofDrainageCheck,
  drainTypeList,
  slabTypeLibrary,
  wallCoping,
  slabEdges,
  wallSlabs,
  slabRoofJoins,
  roofOverhangQuery,
  roofEdgesQuery,
  roofList,
  roofPlanes,
  roofTypeList,
  beamList,
  roofFrameList,
  dormerList,
  dormerTypeList,
  stairList,
  stairGet,
  stairCheck,
  stairContextQuery,
  stairPropose,
  stairDrawing,
  stairPartsQuery,
  stairAssemblyLibrary,
  drawingRender,
  projectSummary,
  stairSolve,
  stairTypeList,
  stairRulesList,
  railingList,
  railingTypeList,
  railingRulesList,
  railingProfileList,
  cabinetList,
  cabinetGet,
  cabinetTypeList,
  furnitureCatalogQuery,
  cabinetAutoDimsQuery,
  cabinetSpaces,
  cabinetFronts,
  cabinetDimsQuery,
  cabinetPartsQuery,
  cabinetBoardEdges,
  elementOutline2d,
  cabinetBentBoards,
  cabinetSlats,
  furnitureList,
  furniturePlanCover,
  ...LABEL_QUERIES,
  cabinetFittingsQuery,
  cabinetGraphicsQuery,
  cabinetLegsQuery,
  cabinetTableQuery,
  cabinetKitQuery,
  cabinetPartTemplates,
  cabinetCheckQuery,
  itemTemplates,
  itemTemplateGet,
  itemTemplateEvaluate,
  itemTemplateUsage,
  itemTemplateFlex,
  itemTemplateFlexMatrix,
  itemTemplatePlacements,
  itemTemplateExport,
  itemSchedule,
  itemUpholstery,
  itemTemplateLanguage,
  itemFunctionsQuery,
  itemList,
  itemWallSpots,
  fixtureRoom,
  itemSymbol,
  applianceList,
  worktopList,
  ...FOUNDATION_QUERIES,
  ...CEILING_QUERIES,
  assemblyList,
  cutoutGapsQuery,
  roofFramePreview,
  roofFrameTrusses,
  beamTypeList,
  sectionModelPoint,
  sectionSnapPoint,
  beamEndsQuery,
  wallTopSlab,
  wallTopChoicesQuery,
  wallRoofTop,
  slabOpeningList,
  roomList,
  roomCategoryList,
  roomDaylightQuery,
  roomTagLeaders,
  coveringTypeList,
  coveringTypeLibrary,
  coveringRoom,
  coveringFinishCheck,
  coveringDivision,
  coveringFaceZones,
  coveringOriginPoints,
  coveringSurfaces,
  coveringJoints,
  coveringTiles,
  roomElevationList,
  roomElevationViewports,
  outlineTempDimensionList,
  furnitureTempDimensions,
  elementTempDimensions,
  view3dList,
  ...SURFACE_QUERIES,
  ...APPEARANCE_QUERIES,
  slabTypeList,
  dimensionList,
  hatchList,
  materialList,
  materialLibrary,
  materialPriorities,
  viewInfo,
  layersTree,
  layerCombinationList,
  viewList,
  viewFolderList,
  viewDiffQuery,
  styleParts,
  styleSummaryQuery,
  displayItems,
  displayCompare,
  displayPreviewQuery,
  wallTypeList,
  wallTypeLibrary,
  elementFind,
  elementInfoQuery,
  elementGraphics,
  scheduleList,
  scheduleFields,
  scheduleTable,
  wallTagList,
  sectionList,
  elevationAround,
  sectionElementsQuery,
  sectionPick,
  sectionPickBoxQuery,
  sectionGripsQuery,
  sectionPresetList,
  levelDimList,
  levelDimTargets,
  planLevelDimList,
  sectionDimList,
  sectionDimSides,
  compositionTagList,
  compositionList,
  typeThermal,
  elementExtendTarget,
  elementTrimTarget,
  groupList,
  groupOfQuery,
  groupMembersQuery,
  selectionWholeKindQuery,
  draftList,
  draftMeasure,
  inputShapes,
  lineTypeList,
  ...TERRAIN_QUERIES,
  ...SITE_PLAN_QUERIES,
];
