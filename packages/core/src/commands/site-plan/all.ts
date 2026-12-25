// Příkazy situace (navrh-situace, etapy S1 až S4).
import {
  siteAddBackdrop,
  siteRemoveBackdrop,
  siteReplaceBackdrop,
  siteSetParcelRole,
  siteSetParcels,
} from './backdrops.ts';
import { situaceCreate } from './create.ts';
import { siteSetLimits, situacePlaceLimits } from './limits.ts';
import { siteSetCadastre, siteSetNames, siteUpdateParcel } from './map.ts';
import { situaceApplyPreset } from './preset.ts';
import { situaceCreateSheet } from './sheet.ts';
import { siteAddUtility, siteDeleteUtility, siteUpdateUtility } from './utilities.ts';
import { situaceMoveNumber, situaceSetBackdrops, situaceSetFrame } from './view.ts';

export const SITE_PLAN_COMMANDS = [
  situaceCreate,
  situaceSetBackdrops,
  situaceSetFrame,
  situaceMoveNumber,
  siteSetParcels,
  siteSetParcelRole,
  siteAddBackdrop,
  siteReplaceBackdrop,
  siteRemoveBackdrop,
  siteSetCadastre,
  siteSetNames,
  siteUpdateParcel,
  siteAddUtility,
  siteUpdateUtility,
  siteDeleteUtility,
  situaceApplyPreset,
  situaceCreateSheet,
  siteSetLimits,
  situacePlaceLimits,
] as const;
