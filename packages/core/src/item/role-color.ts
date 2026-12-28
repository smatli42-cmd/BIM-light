// Barva nábytku bez materiálu (látka, matrace, spotřebič, starší typ sanity) – jedna tabulka pro 3D okno
// i export IFC (navrh-3d-tvary T6). Materiál zvolený v typu má vždy přednost.
import type { Model } from '../model/types.ts';
import type { Item } from './types.ts';

/** Dílec nebo role bez materiálu a bez vlastní barvy role. */
export const FURNITURE_FALLBACK_COLOR = '#d9cbb2';
/** Pracovní deska bez materiálu. */
export const WORKTOP_FALLBACK_COLOR = '#c9b48f';

const ROLE_COLOR: Readonly<Record<string, string>> = {
  upholstery: '#9aa3ad',
  mattress: '#f1efe9',
  // Spotřebiče (S1, Rozhodl Code 8): nerezové tělo, černé sklo čela a varné desky, tmavý ovládací pás.
  casing: '#c9cdd2',
  front: '#202428',
  control: '#3a3f45',
  handle: '#b9bdc2',
  glass: '#15171a',
};
/** Zařizovací předměty bez materiálu (typy starší než role kov a sedátko): bílá keramika a chrom. */
const FIXTURE_COLOR: Readonly<Record<string, string>> = {
  body: '#f6f6f3',
  seat: '#fbfbf9',
  panel: '#fbfbf9',
  metal: '#b4bac0',
  glass: '#dfe9ea',
};
const SANITARY: ReadonlySet<string> = new Set([
  'washbasin',
  'washbasinTop',
  'wc',
  'wcWall',
  'bathtub',
  'shower',
  'showerTray',
  'showerScreen',
  'tapWall',
  'tapConcealed',
  'tapDeck',
  'washbasinDouble',
  'washbasinInset',
  'bidetWall',
  'bidet',
  'bathtubFree',
  'bathtubCorner',
  'kitchenSink',
  'slopSink',
  'towelRadiator',
]);

/** Barva role bez materiálu podle druhu předmětu. */
export function itemRoleColor(model: Model, it: Item, role: string): string {
  const src = model.itemTypes[it.typeId]?.source;
  const sanitary = src && 'template' in src && SANITARY.has(src.template);
  return (sanitary ? FIXTURE_COLOR[role] : undefined) ?? ROLE_COLOR[role] ?? FURNITURE_FALLBACK_COLOR;
}
