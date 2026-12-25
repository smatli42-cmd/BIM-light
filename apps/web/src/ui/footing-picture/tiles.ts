// Dlaždice voleb a miniatury seznamu základů (docs/maketa-zaklady.md, typy.mjs SH, AX, TP a TH).
import type { FootingAxis, FootingProfile, FootingShape, FootingType, FootingTopAt } from '@bim-light/core';
import { picture } from '../window-picture/base.ts';

const tile = (body: string): string => picture(66, 44, body, { cls: 'lp mp sm' });
const mini = (body: string): string => picture(34, 34, body, { cls: 'lp mp sm' });

export const SHAPE_TILES: Readonly<Record<FootingProfile, string>> = {
  rect: tile(
    '<rect class="yi" x="25" y="4" width="16" height="14"/><rect class="yc" x="14" y="18" width="38" height="20"/>',
  ),
  step: tile(
    '<rect class="yi" x="26" y="3" width="14" height="10"/><path class="yc" d="M20 13h26v11h10v14H10V24h10z"/>',
  ),
  taper: tile(
    '<rect class="yi" x="26" y="3" width="14" height="10"/><path class="yc" d="M24 13h18l14 15v10H10V28z"/>',
  ),
};

export const AXIS_TILES: Readonly<Record<FootingAxis, string>> = {
  center: tile(
    '<rect class="en" x="24" y="4" width="18" height="16"/><rect class="yc" x="14" y="20" width="38" height="16"/><path class="la" d="M33 2v38"/>',
  ),
  outer: tile(
    '<rect class="en" x="24" y="4" width="18" height="16"/><rect class="yc" x="24" y="20" width="38" height="16"/><path class="la" d="M24 2v38"/>',
  ),
  inner: tile(
    '<rect class="en" x="24" y="4" width="18" height="16"/><rect class="yc" x="4" y="20" width="38" height="16"/><path class="la" d="M42 2v38"/>',
  ),
};

export const TOP_TILES: Readonly<Record<FootingTopAt, string>> = {
  slab: tile(
    '<rect class="en" x="4" y="8" width="58" height="8"/><rect class="yi" x="25" y="16" width="16" height="10"/><rect class="yc" x="14" y="26" width="38" height="13"/>',
  ),
  host: tile(
    '<rect class="en" x="25" y="3" width="16" height="12"/><rect class="yi" x="25" y="15" width="16" height="11"/><rect class="yc" x="14" y="26" width="38" height="13"/>',
  ),
  level: tile(
    '<path class="la" d="M6 13h54"/><rect class="yi" x="25" y="13" width="16" height="12"/><rect class="yc" x="14" y="25" width="38" height="13"/>',
  ),
};

/** Tvar typu v miniatuře a ve vzoru: jen pas, pas s bedněním, stupňovitý a zkosený pas. */
type Look = 'plain' | 'blocks' | 'step' | 'taper';
const look = (parts: readonly { readonly profile: FootingProfile }[]): Look =>
  parts.find((p) => p.profile !== 'rect')?.profile === 'taper'
    ? 'taper'
    : parts.some((p) => p.profile === 'step')
      ? 'step'
      : parts.length > 1
        ? 'blocks'
        : 'plain';

const THUMBS: Readonly<Record<Look, string>> = {
  blocks: mini(
    '<rect class="yi" x="11" y="4" width="12" height="13"/><rect class="yc" x="4" y="17" width="26" height="13"/>',
  ),
  plain: mini('<rect class="yc" x="8" y="6" width="18" height="24"/>'),
  step: mini(
    '<rect class="yi" x="13" y="3" width="8" height="8"/><path class="yc" d="M9 11h16v9h6v10H3V20h6z"/>',
  ),
  taper: mini(
    '<rect class="yi" x="13" y="3" width="8" height="8"/><path class="yc" d="M11 11h12l8 11v8H3v-8z"/>',
  ),
};

/** Patka v miniatuře: hranol, dva stupně, nebo zkosená. */
const PAD_THUMBS = {
  rect: mini(
    '<path class="yc" d="M5 14l12-6 12 6v10l-12 6-12-6z"/><path class="en0" d="M5 14l12 6 12-6M17 20v10"/>',
  ),
  step: mini(
    '<path class="yc" d="M3 20l14-6 14 6v5l-14 6-14-6z"/><path class="yc" d="M10 12l7-3 7 3v6l-7 3-7-3z"/>',
  ),
  taper: mini(
    '<path class="yc" d="M3 19l8-9 6-3 6 3 8 9v5l-14 6-14-6z"/><path class="en0" d="M11 10l6 3 6-3M3 19l14 6 14-6M17 13v17"/>',
  ),
};
const padLook = (parts: Parameters<typeof look>[0]): FootingProfile => {
  const l = look(parts);
  return l === 'step' || l === 'taper' ? l : 'rect';
};
const padThumb = (t: FootingType) => PAD_THUMBS[padLook(t.parts)];

export const footingThumb = (t: FootingType): string =>
  t.shape === 'pad' ? padThumb(t) : THUMBS[look(t.parts)];

const TEMPLATES: Readonly<Record<Look, string>> = {
  blocks: SHAPE_TILES.rect,
  plain: tile('<rect class="yc" x="20" y="6" width="26" height="32"/>'),
  step: SHAPE_TILES.step,
  taper: SHAPE_TILES.taper,
};
export const templateTile = (
  parts: readonly { readonly profile: FootingProfile }[],
  shape: FootingShape = 'strip',
): string => (shape === 'pad' ? SHAPE_TILES[padLook(parts)] : TEMPLATES[look(parts)]);
