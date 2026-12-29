// Dotazy nábytku a předmětů pro `all.ts` (dvě části kvůli pořadí v seznamu nástrojů). Nový dotaz nábytku = řádek zde.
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
import { worktopList } from './worktops.ts';

export const CABINET_QUERIES = [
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
];

export const FURNITURE_QUERIES = [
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
];
