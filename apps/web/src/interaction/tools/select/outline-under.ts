// Prvek s obrysem pod kurzorem v půdorysu (zábradlí, schodiště, skříň, otvor v desce, deska, střecha) – pořadí
// zkoušení při výběru; vyčleněno ze slab-modes.ts (velikost souboru, základ 33).
import {
  cabinetsAt,
  itemsAt,
  railingsAt,
  roofsAt,
  slabOpeningsAt,
  slabsAt,
  stairsAt,
  symbolsAt,
  worktopsAt,
  type Id,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';
import type { OutlineKind } from './slab-modes.ts';

/** Střecha pod kurzorem: `lines` = jen klik na hranu střechy (okap, hřeben…), jinak i do plochy. */
export function roofUnder(s: Session, p: PointerInfo, lines: boolean): Id | null {
  if (s.screen.isolate || !s.filter.slabs) return null;
  return roofsAt(s.model, s.view, p.world, s.viewport.px(3), !lines)[0] ?? null;
}

/** Otvor v desce, jinak deska pod kurzorem (desky leží pod stěnami – zkouší se až po nich), pak střecha. */
export function outlineUnder(s: Session, p: PointerInfo): { kind: OutlineKind; id: Id } | null {
  if (s.screen.isolate || !s.filter.slabs) return null;
  const tol = s.viewport.px(2);
  // Značka 2D (Z1) leží nad modelem – zkouší se první.
  const symbol = symbolsAt(s.model, s.view, p.world)[0];
  if (symbol) return { kind: 'symbol', id: symbol };
  const railing = railingsAt(s.model, s.view, p.world, s.viewport.px(3))[0];
  if (railing) return { kind: 'railing', id: railing };
  const stair = stairsAt(s.model, s.view, p.world)[0];
  if (stair) return { kind: 'stair', id: stair };
  // Pracovní deska (E4e): hrana a přesah mimo skříňky mají přednost před skříňkou pod deskou.
  const worktop = worktopsAt(s.model, s.view, p.world, s.viewport.px(3))[0];
  if (worktop) return { kind: 'worktop', id: worktop };
  // Skříň stojí na desce – zkouší se před deskou (nábytek N1a).
  const cabinet = cabinetsAt(s.model, s.view, p.world)[0];
  if (cabinet) return { kind: 'cabinet', id: cabinet };
  const item = itemsAt(s.model, s.view, p.world)[0];
  if (item) return { kind: 'item', id: item };
  const hole = slabOpeningsAt(s.model, s.view, p.world, tol)[0];
  if (hole) return { kind: 'hole', id: hole };
  const slab = slabsAt(s.model, s.view, p.world, tol)[0];
  if (slab) return { kind: 'slab', id: slab };
  const roof = roofUnder(s, p, false);
  return roof ? { kind: 'roof', id: roof } : null;
}
