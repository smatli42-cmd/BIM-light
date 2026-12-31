// Prvek s obrysem pod kurzorem v půdorysu (zábradlí, schodiště, skříň, otvor v desce, deska, střecha) – pořadí
// zkoušení při výběru; vyčleněno ze slab-modes.ts (velikost souboru, základ 33).
import {
  beamBoxesAt,
  beamBoxesOver,
  findSlab,
  slabEdgeIndexAt,
  ceilingEdgesAt,
  ceilingsOver,
  footingsAt,
  furnitureUnder,
  railingsAt,
  roofsAt,
  slabOpeningsAt,
  slabsAt,
  stairsAt,
  symbolsAt,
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
  // Půdorys základů: jiné prvky v něm nejsou.
  const footing = footingsAt(s.model, s.view, p.world)[0];
  if (footing) return { kind: 'footing', id: footing };
  // Značka 2D (Z1) leží nad modelem – zkouší se první.
  const symbol = symbolsAt(s.model, s.view, p.world)[0];
  if (symbol) return { kind: 'symbol', id: symbol };
  const railing = railingsAt(s.model, s.view, p.world, s.viewport.px(3))[0];
  if (railing) return { kind: 'railing', id: railing };
  const stair = stairsAt(s.model, s.view, p.world)[0];
  if (stair) return { kind: 'stair', id: stair };
  // Kaslík na trám se chytá za hrany dna jako podhled.
  const box = beamBoxesAt(s.model, s.view, p.world, s.viewport.px(4))[0];
  if (box) return { kind: 'beamBox', id: box };
  // Podhled nemá v půdorysu plochu: chytá se za čáry, které kreslí (okraj, rub kaslíku, LED), i nad nábytkem.
  const ceiling = ceilingEdgesAt(s.model, s.view, p.world, s.viewport.px(4))[0];
  if (ceiling) return { kind: 'ceiling', id: ceiling };
  // V pohledu na strop má podhled i kaslík viditelnou plochu.
  const bottom = s.view.kind === 'ceiling' ? beamBoxesOver(s.model, s.view, p.world)[0] : undefined;
  if (bottom) return { kind: 'beamBox', id: bottom };
  const board = s.view.kind === 'ceiling' ? ceilingsOver(s.model, s.view, p.world)[0] : undefined;
  if (board) return { kind: 'ceiling', id: board };
  // Nábytek a předměty stojí na desce – zkouší se před ní; co leží nahoře (umyvadlo v desce), má přednost.
  const piece = furnitureUnder(s.model, s.view, p.world, s.viewport.px(3))[0];
  if (piece) return piece;
  const hole = slabOpeningsAt(s.model, s.view, p.world, tol)[0];
  if (hole) return { kind: 'hole', id: hole };
  const slab = slabsAt(s.model, s.view, p.world, tol)[0];
  if (slab) return { kind: 'slab', id: slab };
  const roof = roofUnder(s, p, false);
  return roof ? { kind: 'roof', id: roof } : null;
}

/** Plocha nevybrané desky nebo střechy dál od hrany: klik ji vybere, tah z ní ale táhne rámeček výběru. */
export function isOpenArea(s: Session, hit: { kind: OutlineKind; id: Id }, p: PointerInfo): boolean {
  if (hit.kind === 'roof') return !s.selection.roofs.includes(hit.id);
  if (hit.kind !== 'slab' || s.selection.slabs.includes(hit.id)) return false;
  const slab = findSlab(s.model, hit.id);
  return !!slab && slabEdgeIndexAt(slab, p.world, s.viewport.px(7)) === null;
}
