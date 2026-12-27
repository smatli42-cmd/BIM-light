// Co ukáže velká kresba vedle panelu: skříň bez dvířek (Vnitřek), nebo s čely – podle zapnutého nástroje, otevřené
// stránky a vybrané věci.
import type { Cabinet } from '@bim-light/core';
import { menuOf, pickKindOf } from '../../session/cabinet-menu.ts';
import { faceToolOf } from '../../session/cabinet-face-tool.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { lastStepOf } from '../../session/cabinet-step.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import type { GroupKey } from '../cabinet-panel/summary.ts';

/** Stránka panelu → skupina, podle které kresba vypadá. */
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

/** Skupiny, které nastavují jednu přihrádku: kresba ji ukáže modře. */
export const perSpace = (g: GroupKey) => g === 'vnitrek' || g === 'cela' || g === 'vzhled';

export function menuStage(c: Cabinet): GroupKey {
  if (c.table) return 'rozmery';
  if (insideToolOf(c.id) || faceToolOf(c.id) || lastStepOf(c)?.inside) return 'vnitrek';
  // Podpěra, konzole a výřez patří dovnitř; čalounění a doplňky jdou i na čela.
  const job = placeToolOf(c.id)?.job;
  if (job && ['cutout', 'support'].includes(job.kind)) return 'vnitrek';
  if (job?.kind === 'fitting' && ['bracket', 'pin', 'led'].includes(job.fitting)) return 'vnitrek';
  const page = menuOf(c).page;
  const own = page && OF_PAGE[page];
  if (own) return own;
  const kind = pickKindOf(c);
  if (!kind) return 'rozmery';
  // Panel a díl na dvířkách jsou vidět jen s dvířky; na vnitřní desce ukáže kresba tu desku rozvinutou.
  return ['celo', 'panel', 'dil', 'mezi', 'grafika'].includes(kind) ? 'cela' : 'vnitrek';
}
