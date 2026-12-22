// Dlaždice voleb zábradlí a miniatura seznamu (docs/maketa-editor-typu-ostatni.md 2.5): profil madla, kotvení, místo
// na stupni, výplň a zakončení.
import {
  RAIL_PROFILES,
  type RailingInfillKind,
  type RailingPostMount,
  type RailingPostOnTread,
  type RailingType,
  type RailProfile,
} from '@bim-light/core';
import { picture } from '../window-picture/base.ts';
import { railShape } from './shapes.ts';

const tile = (body: string): string => picture(62, 44, body, { cls: 'lp mp sm' });
const FRAME = 'M5 7h52M9 7v32M53 7v32';
const pane = (cls: string) => `<path class="${cls}" d="M13 11h36v24H13z"/>`;
const lines = (d: string) => `<path class="tl" d="${d}"/>`;

/** Průřez madla v poměru skutečných rozměrů profilu. */
export function profileTile(p: RailProfile): string {
  const { width, depth } = RAIL_PROFILES[p];
  return tile(railShape(p, [31, 22], width * 0.29, Math.max(3.4, depth * 0.29), 'yc'));
}

export const INFILL_TILES: Readonly<Record<RailingInfillKind, string>> = {
  bars: tile(lines(`${FRAME}M17 11v24M25 11v24M33 11v24M41 11v24M48 11v24M9 35h44`)),
  cables: tile(lines(`${FRAME}M9 14h44M9 20h44M9 26h44M9 32h44`)),
  glass: tile(pane('yi') + lines(FRAME)),
  panel: tile(pane('yc') + lines(FRAME)),
  none: tile(lines(FRAME)),
};

export const MOUNT_TILES: Readonly<Record<RailingPostMount, string>> = {
  top: tile(
    '<rect class="env" x="4" y="28" width="44" height="13"/><path class="yc" d="M34 3h6v25h-6zM29 25.500h16v2.500h-16z"/>',
  ),
  side: tile(
    '<rect class="env" x="4" y="22" width="36" height="16"/><path class="yc" d="M46 3h6v33h-6zM40 25h6v3h-6zM40 32h6v3h-6z"/>',
  ),
};

const onTread = (x: number) =>
  tile(`<path class="env" d="M3 42V32H22V20H48V8H60V42Z"/><path class="yc" d="M${x} 1h4v19h-4z"/>`);
export const TREAD_TILES: Readonly<Record<RailingPostOnTread, string>> = {
  front: onTread(25),
  middle: onTread(33),
  back: onTread(42),
};

export const END_TILES: Readonly<Record<RailingType['end'], string>> = {
  straight: tile(`<path class="tr" d="M4 14h46"/>${lines('M26 17v24')}`),
  down: tile(`<path class="tr" d="M4 14h44q4 0 4 4v14"/>${lines('M26 17v24')}`),
};

const POSTS = 'M3 7h28M6 7v21M28 7v21';
const THUMBS: Readonly<Record<RailingInfillKind, string>> = {
  bars: `<path class="tn" d="${POSTS}M10.500 10v15M14.500 10v15M19 10v15M23.500 10v15M6 25h22"/>`,
  cables: `<path class="tn" d="${POSTS}M6 12h22M6 16h22M6 20h22M6 24h22"/>`,
  glass: `<path class="yi" d="M8 10h18v15H8z"/><path class="tn" d="${POSTS}"/>`,
  panel: `<path class="yc" d="M8 10h18v15H8z"/><path class="tn" d="${POSTS}"/>`,
  none: `<path class="tn" d="${POSTS}"/>`,
};
export const railingThumb = (t: Pick<RailingType, 'infill'>): string =>
  picture(34, 34, THUMBS[t.infill.kind], { cls: 'lp mp sm' });
