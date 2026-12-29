// Příkazy předmětů – volný nábytek (návrh volného nábytku P1, značka typu P2), spotřebiče (S1–S3).
import { applianceLibrary, appliancePlaceHood, applianceSetType } from '../appliance/appliance.ts';
import { applianceRestoreCabinet } from '../appliance/arrange.ts';
import { itemAttachToWall } from './along.ts';
import { itemArray } from './array.ts';
import { itemChangeKind } from './change-kind.ts';
import { fixtureDimension } from './fixture-dims.ts';
import { fixtureTag } from './fixture-tags.ts';
import { itemFillFace, itemMirrorOnFace } from './face-tools.ts';
import { itemDelete, itemPlace } from './place.ts';
import { itemUpdate } from './update.ts';
import { itemRotate90 } from './rotate.ts';
import { itemTypeResetSymbol, itemTypeSetSymbol } from './symbol.ts';
import { itemTypeApplySymbol, itemTypeEditSymbol } from './symbol-block.ts';
import { ITEM_TEMPLATE_COMMANDS } from './template.ts';
import { itemTemplateImport } from './template-file.ts';
import { TEMPLATE_MEASURE_COMMANDS } from './template-measures.ts';
import { TEMPLATE_OUTLINE_COMMANDS } from './template-outline.ts';
import { TEMPLATE_PART_COMMANDS } from './template-parts.ts';
import { TEMPLATE_RULE_COMMANDS } from './template-rules.ts';
import { itemTypeCreate, itemTypeDelete, itemTypeDuplicate, itemTypeUpdate } from './types.ts';

export const ITEM_COMMANDS = [
  itemTypeCreate,
  itemTypeUpdate,
  itemTypeDuplicate,
  itemTypeDelete,
  itemTypeSetSymbol,
  itemTypeResetSymbol,
  itemTypeEditSymbol,
  itemTypeApplySymbol,
  itemPlace,
  itemUpdate,
  itemDelete,
  itemAttachToWall,
  itemChangeKind,
  itemArray,
  itemFillFace,
  itemMirrorOnFace,
  itemRotate90,
  fixtureDimension,
  fixtureTag,
  applianceSetType,
  applianceLibrary,
  appliancePlaceHood,
  applianceRestoreCabinet,
  ...ITEM_TEMPLATE_COMMANDS,
  itemTemplateImport,
  ...TEMPLATE_MEASURE_COMMANDS,
  ...TEMPLATE_PART_COMMANDS,
  ...TEMPLATE_OUTLINE_COMMANDS,
  ...TEMPLATE_RULE_COMMANDS,
];
