// Všechny prvky pod kurzorem v půdorysu v pořadí přednosti kliku (pro Tab a předvýběr; pravidla-interakce:
// Výběr – Tab): vpusť, otvor, hrana střechy, trámy, stěny, zábradlí, schodiště, nábytek, popisek místnosti,
// otvor v desce, deska, plocha střechy.
import {
  beamsAt,
  cabinetsAt,
  itemsAt,
  roofsAt,
  roomStampsAt,
  slabOpeningsAt,
  slabsAt,
  railingsAt,
  stairsAt,
  worktopsAt,
  type Id,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';
import { drainUnder } from './drain-ops.ts';
import { openingUnder, wallsUnder } from './under.ts';

export function allUnder(s: Session, p: PointerInfo): Id[] {
  if (s.screen.isolate) return [];
  const { model: m, view: v } = s;
  const px = (n: number) => s.viewport.px(n);
  const slabs = s.filter.slabs;
  const rooms = s.filter.rooms;
  const opening = openingUnder(s, p);
  const drain = drainUnder(s, p);
  return [
    ...(drain ? [drain] : []),
    ...(opening ? [opening] : []),
    ...(slabs ? roofsAt(m, v, p.world, px(3), false) : []),
    ...beamsAt(m, v, p.world, px(3)),
    ...wallsUnder(s, p),
    ...(slabs ? railingsAt(m, v, p.world, px(3)) : []),
    ...(slabs ? stairsAt(m, v, p.world) : []),
    ...cabinetsAt(m, v, p.world),
    // Pracovní deska (E4e) leží na skříňkách – Tab ji vybere i uvnitř.
    ...worktopsAt(m, v, p.world, px(3), true),
    ...itemsAt(m, v, p.world),
    ...(rooms ? roomStampsAt(m, v, p.world, px(3)) : []),
    ...(slabs ? slabOpeningsAt(m, v, p.world, px(2)) : []),
    ...(slabs ? slabsAt(m, v, p.world, px(2)) : []),
    ...(slabs ? roofsAt(m, v, p.world, px(3), true) : []),
  ];
}
