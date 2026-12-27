// Vybraná věc v hlavě panelu nábytku: název a obrázek podle druhu (maketa 1.2); bez výběru celý kus.
import {
  FITTING_NAMES,
  FITTING_PREFIX,
  graphicLabel,
  type CabinetGraphic,
  kitOf,
  pickedItem,
  pickedProfilePart,
  type Cabinet,
  type FittingKind,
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
  grafika: 'grafika',
  nozka: 'soklN',
  podnozS: 'pod_frame',
  noha: 'pod_legs',
  lub: 'pod_frame',
  lista: 'listyV',
  deskaS: 'top_rect',
  panel: 'calPanel',
  dil: 'dilAi',
  mezi: 'sedakMezi',
};

const FITTING_PICS: Readonly<Partial<Record<FittingKind, string>>> = {
  ...{ led: 'led', caster: 'kolecka', foot: 'nozky', base: 'podAi', bracket: 'konzole', pin: 'trny' },
  hangerRail: 'vesLista',
};
const HINGE_PICS = { left: 'dvL', right: 'dvP', top: 'vyklop', bottom: 'sklop' } as const;
const pickedFitting = (c: Cabinet) =>
  c.fittings?.find((x) => FITTING_PREFIX + x.id === pickedBoardsOf(c.id)[0]);

/** Obrázek vybrané věci; opěrák, výklop a každé kování mají svůj. */
export function picOfPick(m: Model, c: Cabinet, kind: PickKind): string {
  if (kind === 'kovani') return FITTING_PICS[pickedFitting(c)?.kind ?? 'hook'] ?? PICK_PICS.kovani;
  if (kind === 'celo') return HINGE_PICS[pickedBoard(c)?.hinge ?? 'left'];
  const mount = kind === 'mezi' && pickedItem(m, pickedBoardsOf(c.id)[0])?.mount;
  return mount && mount.kind === 'between' && mount.pose === 'back' ? 'operakMezi' : PICK_PICS[kind];
}

export const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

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

/** Název grafiky: soubor a text tak, jak jsou napsané. */
export const graphicName = (m: Model, g: CabinetGraphic) =>
  g.source.kind === 'symbol' ? upper(graphicLabel(m, g)) : graphicLabel(m, g);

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
      const f = pickedFitting(c);
      return f ? upper(FITTING_NAMES[f.kind]) : 'Kování';
    }
    case 'grafika': {
      const g = pickedFitting(c)?.graphic;
      return g ? graphicName(m, g) : 'Grafika';
    }
    case 'panel':
    case 'dil':
    case 'mezi':
      return itemName(m, pickedItem(m, ids[0]));
    case 'noha':
    case 'lub':
    case 'lista':
      return upper(pickedProfilePart(c, ids[0] ?? '')?.name ?? 'díl');
    case 'podnozS':
      return upper(pickedBoard(c)?.name ?? pickedProfilePart(c, ids[0] ?? '')?.name ?? 'podnož');
    case 'deskaS':
      return 'Deska stolu';
    default:
      return upper(pickedBoard(c)?.name || 'deska');
  }
}

/** Stůl do téhle výšky je konferenční (mm). */
const COFFEE = 550;

/** Kus z volných dílců: deska na podpěrách, šatní deska, police na konzolích, plovoucí. */
function piecePic(c: Cabinet): string {
  if (c.boards.some((b) => b.role === 'tableTop')) return 'd_deska';
  const kinds = new Set((c.fittings ?? []).map((f) => f.kind));
  if (kinds.has('hook') || c.boards.some((b) => b.role === 'mirror')) return 'd_satniD';
  return kinds.has('bracket') ? 'd_policeK' : 'd_policeP';
}

/** Obrázek celého kusu podle toho, co v něm je. */
export function wholePic(c: Cabinet): string {
  if (c.table) {
    if (c.table.shape === 'round') return 'd_stulK';
    if (c.table.height <= COFFEE) return 'd_stolek';
    return c.table.base === 'legs' ? 'd_stulJ' : 'd_stul';
  }
  if (!c.corpus) return piecePic(c);
  const kit = kitOf(c)?.kind;
  if (kit) return kit === 'bench' ? 'd_lavice' : 'd_pult';
  const all = leavesOf(c).map((l) => l.panel);
  if (all.some((p) => p.rails?.length)) return 'd_satni';
  if (all.length && all.every((p) => p.front === 'drawers')) return 'd_komoda';
  return all.some((p) => p.front === 'door' || p.front === 'doors') ? 'd_dvirka' : 'd_regal';
}
