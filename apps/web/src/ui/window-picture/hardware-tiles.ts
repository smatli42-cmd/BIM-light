// Dlaždice kování: jednoduché značky kliky, rozety a zámku (maketa editoru typů, sekce Kování).
import type { HandleKind, LockKind, Rosette } from '@bim-light/core';
import { rem } from '../field-picture/solids.ts';

const icon = (body: string): string =>
  `<svg class="fp-pic wp sm" width="${rem(46)}" height="${rem(46)}" viewBox="0 0 46 46" aria-hidden="true">${body}</svg>`;

const LEAF = '<path class="lc" d="M23 4v38"/>';
const INSIDE =
  '<rect class="ros" x="7" y="17" width="9" height="9" rx="4.5"/><path class="hw" d="M12 21.5H3"/>';
const NONE = '<circle class="lc" cx="23" cy="23" r="10" stroke-dasharray="3 2.5"/>';
const LOCK = '<circle class="ros" cx="23" cy="23" r="11"/>';

const HANDLE: Readonly<Record<HandleKind, string>> = {
  none: `${NONE}<path class="lc" d="M15 31l16-16"/>`,
  window: '<rect class="ros" x="19" y="10" width="8" height="15" rx="2"/><path class="hw" d="M23 15v22"/>',
  lever: `${LEAF}${INSIDE}<rect class="ros" x="30" y="17" width="9" height="9" rx="4.5"/><path class="hw" d="M34.5 21.5H44"/>`,
  knob: `${LEAF}${INSIDE}<circle class="hwb" cx="34.5" cy="21.5" r="7"/>`,
  pull: '<path class="hw" d="M23 6v34"/><path class="lc" d="M19 10h4M19 36h4"/>',
  slide: '<rect class="hwb" x="18" y="9" width="10" height="28" rx="2"/><path class="lc" d="M23 14v18"/>',
  flush:
    '<rect class="hwb" x="17" y="12" width="12" height="22" rx="6"/><path class="lc" d="M20 23a3 6 0 0 0 6 0"/>',
};
const ROSETTE: Readonly<Record<Rosette, string>> = {
  rosette:
    '<circle class="ros" cx="17" cy="14" r="6"/><path class="hw" d="M17 14h22"/>' +
    '<circle class="ros" cx="17" cy="34" r="5"/><path class="lc" d="M17 32v4"/>',
  plate:
    '<rect class="ros" x="11" y="6" width="12" height="34" rx="2"/><path class="hw" d="M17 14h22"/>' +
    '<path class="lc" d="M17 30v5"/>',
  none: '<path class="hw" d="M17 20h22"/>',
};
const LOCKS: Readonly<Record<LockKind, string>> = {
  none: NONE,
  key: `${LOCK}<path class="la" d="M23 17a3 3 0 1 1 0 6M21.5 22.5 20.5 30h5l-1-7.5"/>`,
  cylinder: `${LOCK}<path class="la" d="M23 15.5a4.5 4.5 0 0 1 2.3 8.4V31h-4.6v-7.1A4.5 4.5 0 0 1 23 15.5z"/>`,
  wc: `${LOCK}<circle class="la" cx="23" cy="23" r="5"/><path class="hw" d="M19 23h8"/>`,
};

export const handleTile = (k: HandleKind): string => icon(HANDLE[k]);
export const rosetteTile = (k: Rosette): string => icon(ROSETTE[k]);
export const lockTile = (k: LockKind): string => icon(LOCKS[k]);
