// Předměty, které leží na pracovní desce nebo dílci skříně nebo jsou v nich osazené (základ 19): cesta od skříně
// k předmětu v info boxu. Totéž AI čte z item.list › mount.host.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { faceOf } from '../mount-types.ts';
import { TEMPLATES } from '../templates/index.ts';
import { typeTemplate } from '../template-for.ts';
import { seatingOf } from './resolve.ts';
import { plainName, type SeatingKind } from './types.ts';

export interface HostedItem {
  readonly id: Id;
  /** Název typu bez osazení. */
  readonly name: string;
  /** Osazení; null = předmět na ploše jen stojí (tiskárna). */
  readonly seating: SeatingKind | null;
}

/** Předměty na horním líci skříní a desek `hosts`. */
export function itemsHostedBy(m: Model, hosts: readonly Id[]): HostedItem[] {
  const own = new Set(hosts);
  return Object.values(m.items).flatMap((it) => {
    const face = faceOf(it);
    const type = m.itemTypes[it.typeId];
    if (!type || face?.side !== 'top') return [];
    const h = face.host;
    const on =
      'worktop' in h
        ? own.has(h.worktop) || (!!h.cabinet && own.has(h.cabinet))
        : 'board' in h && own.has(h.board[0]);
    if (!on) return [];
    const known = 'custom' in type.source || TEMPLATES[type.source.template];
    const seat = known ? seatingOf(typeTemplate(m, type), type, it.params) : null;
    return [{ id: it.id, name: plainName(type.name), seating: seat?.kind ?? null }];
  });
}
