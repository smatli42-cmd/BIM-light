// Co ukáže velká kresba vedle panelu: skříň bez dvířek (Vnitřek), nebo s čely. Bez přepínače nabytek-menu podle
// otevřené skupiny dosavadního panelu, s ním podle zapnutého nástroje, otevřené stránky a vybrané věci.
import type { Cabinet } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { menuOf, pickKindOf } from '../../session/cabinet-menu.ts';
import { faceToolOf } from '../../session/cabinet-face-tool.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { openGroupOf } from '../cabinet-panel/open-group.ts';
import type { GroupKey } from '../cabinet-panel/summary.ts';

/** Stránka panelu → skupina dosavadního panelu, podle které kresba vypadá. */
const OF_PAGE: Readonly<Record<string, GroupKey>> = {
  vnitrek: 'vnitrek',
  desky: 'vnitrek',
  vestavby: 'vnitrek',
  cela: 'cela',
  posuvne: 'cela',
  vzhled: 'vzhled',
  uchytky: 'vzhled',
  sokl: 'sokl',
  listy: 'listy',
};

export function menuStage(c: Cabinet): GroupKey {
  if (c.table) return 'rozmery';
  if (insideToolOf(c.id) || faceToolOf(c.id)) return 'vnitrek';
  // Podpěra, konzole a výřez patří dovnitř; čalounění a doplňky jdou i na čela.
  const job = placeToolOf(c.id)?.job;
  if (job && ['cutout', 'support'].includes(job.kind)) return 'vnitrek';
  if (job?.kind === 'fitting' && ['bracket', 'pin'].includes(job.fitting)) return 'vnitrek';
  const page = menuOf(c).page;
  const own = page && OF_PAGE[page];
  if (own) return own;
  const kind = pickKindOf(c);
  if (!kind) return 'rozmery';
  // Panel a díl na dvířkách jsou vidět jen s dvířky; na vnitřní desce ukáže kresba tu desku rozvinutou.
  return ['celo', 'panel', 'dil', 'mezi'].includes(kind) ? 'cela' : 'vnitrek';
}

export const stageGroupOf = (c: Cabinet): GroupKey | null =>
  flag('nabytek-menu') ? menuStage(c) : openGroupOf(c.id);
