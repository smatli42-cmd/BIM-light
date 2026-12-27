// Hromadné příkazy Obsahu a Organizátoru pohromadě (navrh-obsah OB4).
import { organizerPlaceViews } from './place.ts';
import {
  organizerAddViews,
  organizerDeleteViews,
  organizerRemoveViews,
  organizerUpdateViews,
} from './views.ts';

export const ORGANIZER_MANY_COMMANDS = [
  organizerAddViews,
  organizerPlaceViews,
  organizerUpdateViews,
  organizerRemoveViews,
  organizerDeleteViews,
] as const;
