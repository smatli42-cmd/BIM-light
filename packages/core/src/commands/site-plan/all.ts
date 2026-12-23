// Příkazy situace (navrh-situace, etapa S1).
import {
  siteAddBackdrop,
  siteRemoveBackdrop,
  siteReplaceBackdrop,
  siteSetParcelRole,
  siteSetParcels,
} from './backdrops.ts';
import { situaceCreate, situaceMoveNumber, situaceSetBackdrops, situaceSetFrame } from './view.ts';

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
] as const;
