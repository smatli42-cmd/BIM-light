// Základ ručně odsunutý od svého místa: má vlastní odsazení, osu nebo natočení, nebo se od stěny (sloupku)
// osamostatnil a hostitel nad ním pořád je. Jen takový jde vrátit příkazem footing.alignToWall.
import type { Model } from '../model/types.ts';
import { candidateUnderAxis, postOver } from './attach.ts';
import type { FootingSolved } from './foundation.ts';

export function footingMoved(m: Model, s: FootingSolved): boolean {
  if (s.footing.place.on !== 'host') return !!(s.pad ? postOver(m, s) : candidateUnderAxis(m, s));
  const { axis, offset, offsetY, angle } = s.footing.manual ?? {};
  return !!offset || !!offsetY || !!angle || (axis !== undefined && axis !== s.type.axis);
}
