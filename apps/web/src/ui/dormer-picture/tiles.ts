// Obrázky voleb a řádku seznamu vikýřů (maketa ostatních prvků, vikyr.mjs).
import type { DormerKind } from '@bim-light/core';
import { picture } from '../window-picture/base.ts';

const tile = (body: string): string =>
  picture(66, 44, `<path class="en" d="M3 41L20 5H63V41Z"/>${body}`, { cls: 'lp mp sm' });

/** Tvary makety; sedlový a valbový zatím program nemá. */
export const SHAPE_TILES: Readonly<Record<DormerKind | 'gable' | 'hip', string>> = {
  shed: tile('<path class="yi" d="M20 34V19H48V34Z"/><path class="yc" d="M17 19V14L24 9H54L51 19Z"/>'),
  gable: tile(
    '<path class="yi" d="M22 34V21L34 11L46 21V34Z"/><path class="yc" d="M18 24L34 10L42 5L58 17L50 24L34 10"/>',
  ),
  hip: tile('<path class="yi" d="M22 34V22H46V34Z"/><path class="yc" d="M18 23L34 11L44 7L56 17L50 23Z"/>'),
};

export const DORMER_THUMB = picture(
  34,
  34,
  '<path class="yil dc-line" d="M2 31L27 4"/><path class="yc" d="M12 20V11L24 7L24.5 7.5Z"/>',
  { cls: 'lp sm' },
);
