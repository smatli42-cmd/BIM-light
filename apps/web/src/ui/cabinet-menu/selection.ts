// Vybraná věc v hlavě panelu nábytku: název a obrázek podle druhu (maketa 1.2); bez výběru celý kus.
import {
  FITTING_NAMES,
  FITTING_PREFIX,
  pickedItem,
  type Cabinet,
  type Item,
  type Model,
} from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import type { PickKind } from '../../session/cabinet-menu.ts';
import { currentLeaf, leavesOf, plural } from '../cabinet-panel/summary.ts';
import { pickedBoard } from './ctx.ts';

/** Obrázek druhu vybrané věci. */
export const PICK_PICS: Readonly<Record<PickKind, string>> = {
  prihradka: 'vnitrek',
  pricka: 'pricka',
  police: 'policeP',
  bok: 'sBok',
  deska: 'desky',
  celo: 'dvL',
  tyc: 'tyc',
  calouneni: 'calouneni',
  kovani: 'kovani',
  nozka: 'soklN',
  podnozS: 'pod_frame',
  deskaS: 'top_rect',
  panel: 'calPanel',
  dil: 'dilAi',
  mezi: 'sedakMezi',
};

/** Obrázek vybrané věci; opěrák má svůj. */
export function picOfPick(m: Model, c: Cabinet, kind: PickKind): string {
  const mount = kind === 'mezi' && pickedItem(m, pickedBoardsOf(c.id)[0])?.mount;
  return mount && mount.kind === 'between' && mount.pose === 'back' ? 'operakMezi' : PICK_PICS[kind];
}

const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function spaceName(c: Cabinet): string {
  const picked = pickedSpacesOf(c.id);
  if (picked.length > 1) return plural(picked.length, 'přihrádka', 'přihrádky', 'přihrádek');
  if (!leavesOf(c).some((l) => l.path.join() === picked[0]?.join())) return 'Skupina přihrádek';
  return leavesOf(c).length > 1 ? `Přihrádka ${currentLeaf(c, picked) + 1}` : 'Přihrádka';
}

/** Panel, sedák nebo díl z AI podle toho, co v modelu je. */
export function itemName(m: Model, it: Item | null): string {
  if (it?.mount?.kind === 'between')
    return it.mount.pose === 'seat' ? 'Sedák mezi skříněmi' : 'Opěrák mezi skříněmi';
  return (it && m.itemTypes[it.typeId]?.name) || 'Díl';
}

export function pickName(m: Model, c: Cabinet, kind: PickKind): string {
  const ids = pickedBoardsOf(c.id);
  if (ids.length > 1) return plural(ids.length, 'díl', 'díly', 'dílů');
  switch (kind) {
    case 'prihradka':
      return spaceName(c);
    case 'tyc':
      return 'Šatní tyč';
    case 'nozka':
      return 'Nožky';
    case 'calouneni':
      return 'Čalounění';
    case 'kovani': {
      const f = c.fittings?.find((x) => FITTING_PREFIX + x.id === ids[0]);
      return f ? FITTING_NAMES[f.kind] : 'Kování';
    }
    case 'panel':
    case 'dil':
    case 'mezi':
      return itemName(m, pickedItem(m, ids[0]));
    case 'deskaS':
      return 'Deska stolu';
    default:
      return upper(pickedBoard(c)?.name || 'deska');
  }
}

/** Obrázek celého kusu podle toho, co v něm je. */
export function wholePic(c: Cabinet): string {
  if (c.kind === 'table') return 'd_stul';
  const all = leavesOf(c).map((l) => l.panel);
  if (all.some((p) => p.rails?.length)) return 'd_satni';
  if (all.length && all.every((p) => p.front === 'drawers')) return 'd_komoda';
  return all.some((p) => p.front === 'door' || p.front === 'doors') ? 'd_dvirka' : 'd_regal';
}
