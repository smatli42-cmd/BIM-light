// Vybraná věc v hlavě panelu sestavy: název, obrázek a souhrn měr (maketa 1.2).
import {
  assemblyMembers,
  cabinetBox,
  memberMarks,
  shownName,
  type Cabinet,
  type FurnitureAssembly,
  type Model,
  type SharedPartKind,
} from '@bim-light/core';
import { asmKind } from '../../../session/assembly-menu.ts';
import { assemblyPick, assemblyPicks } from '../../../session/assembly-editor.ts';
import { softItem } from '../../../session/assembly-soft.ts';
import { plural } from '../../cabinet-panel/summary.ts';
import { itemName, wholePic } from '../selection.ts';
import { isBuiltin, itemsOnTop, type Asm } from './deck.ts';

export const SHARED_PICS: Readonly<Record<SharedPartKind, string>> = {
  topCover: 'sKryci',
  plinth: 'sSokl',
  sideCover: 'sBok',
  backCover: 'sZada',
  strip: 'sLista',
  seat: 'sedakS',
  backrest: 'operakS',
  custom: 'volna',
};

const isSink = (m: Model, it: Parameters<typeof isBuiltin>[1]) =>
  isBuiltin(m, it, 'sink') || isBuiltin(m, it, 'kitchenSink');

/** Obrázek kusu: kuchyňské skříňky pozná podle desky nad nimi a výšky nad podlahou, ostatní podle obsahu. */
export function piecePic(m: Model, c: Cabinet): string {
  if (!c.corpus) return wholePic(c);
  if (c.corpus.bay) return 'mycka';
  const top = Object.values(m.worktops).find((w) => w.cabinetIds.includes(c.id));
  if (!top) return c.elevation > 1000 ? 'd_kuchH' : wholePic(c);
  const over = itemsOnTop(m, top).filter((it) => {
    const h = it.mount?.kind === 'face' ? it.mount.host : null;
    return h && 'worktop' in h && h.cabinet === c.id;
  });
  return over.some((it) => isSink(m, it)) ? 'd_drez' : 'd_kuchS';
}

/** „600 × 860 × 560“ – šířka, výška, hloubka. */
export function pieceSize(c: Cabinet): string {
  const k = c.corpus ?? c.table;
  const b = cabinetBox(c);
  const v = k ? [k.width, k.height, k.depth] : [b.dx, b.dz, b.dy];
  return v.map((n) => Math.round(n)).join(' × ');
}

export const markIn = (m: Model, a: FurnitureAssembly, c: Cabinet) => memberMarks(m, a).get(c.id) ?? c.mark;

export const wholeNote = (m: Model, a: FurnitureAssembly) =>
  [a.mark, plural(assemblyMembers(m, a).length, 'kus', 'kusy', 'kusů')].filter(Boolean).join(', ');

/** Název a obrázek vybrané věci; null = nic není vybrané. */
export function pickedTitle({ s, a }: Asm): { name: string; pic: string } | null {
  const m = s.model;
  const it = softItem(s, a);
  const c = m.cabinets[assemblyPick(a.id) ?? ''];
  switch (asmKind(s, a)) {
    case 'vice':
      return { name: `Vybráno ${assemblyPicks(a.id).length}`, pic: 'pridatKus' };
    case 'deska':
      return { name: m.worktops[assemblyPick(a.id) ?? '']?.name || 'Pracovní deska', pic: 'pracDeska' };
    case 'spolecny':
      return c?.shared ? { name: c.name, pic: SHARED_PICS[c.shared.kind] } : null;
    case 'kus':
      return c ? { name: shownName(m, c) || markIn(m, a, c), pic: piecePic(m, c) } : null;
    case 'naDesce':
      return it && { name: itemName(m, it), pic: deckPic(m, it) };
    case 'calouneni': {
      const pose = it?.mount?.kind === 'between' && it.mount.pose;
      return {
        name: itemName(m, it),
        pic: pose ? (pose === 'seat' ? 'sedakMezi' : 'operakMezi') : 'calPanel',
      };
    }
    case 'dil':
      return { name: itemName(m, it), pic: 'dilAi' };
    case null:
      return null;
  }
}

export const deckPic = (m: Model, it: Parameters<typeof isBuiltin>[1]) =>
  isBuiltin(m, it, 'hob')
    ? 'varna'
    : isSink(m, it)
      ? 'drez'
      : isBuiltin(m, it, 'hood')
        ? 'digestor'
        : isBuiltin(m, it, 'washbasinTop') || isBuiltin(m, it, 'washbasinInset')
          ? 'umyvadlo'
          : 'dilAi';
