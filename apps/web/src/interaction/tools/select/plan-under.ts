// Všechny prvky pod kurzorem v půdorysu v pořadí přednosti kliku (pro Tab a předvýběr; pravidla-interakce:
// Výběr – Tab): vpusť, otvor, hrana střechy, trámy, stěny, zábradlí, schodiště, čáry podhledu, nábytek, popisek místnosti,
// otvor v desce, deska, plocha střechy.
import {
  beamBoxesAt,
  beamBoxesOver,
  beamsAt,
  ceilingEdgesAt,
  ceilingsOver,
  footingsAt,
  furnitureUnder,
  roofsAt,
  roomStampsAt,
  slabOpeningsAt,
  slabsAt,
  railingsAt,
  stairsAt,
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
    ...(slabs ? footingsAt(m, v, p.world) : []),
    ...(slabs ? railingsAt(m, v, p.world, px(3)) : []),
    ...(slabs ? stairsAt(m, v, p.world) : []),
    ...(slabs ? beamBoxesAt(m, v, p.world, px(4)) : []),
    ...(slabs ? ceilingEdgesAt(m, v, p.world, px(4)) : []),
    // Co leží nahoře, má přednost; pracovní desku (E4e) pod kurzorem vybere Tab i uvnitř.
    ...furnitureUnder(m, v, p.world, px(3), true).map((h) => h.id),
    ...(rooms ? roomStampsAt(m, v, p.world, px(3)) : []),
    ...(slabs ? slabOpeningsAt(m, v, p.world, px(2)) : []),
    ...(slabs ? slabsAt(m, v, p.world, px(2)) : []),
    ...(slabs ? roofsAt(m, v, p.world, px(3), true) : []),
    // Podhled je nad řezem půdorysu: Tab ho nabídne až po všem, co je pod kurzorem nakreslené.
    ...(slabs ? beamBoxesOver(m, v, p.world) : []),
    ...(slabs ? ceilingsOver(m, v, p.world) : []),
  ];
}
