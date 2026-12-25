// Skutečný tvar šatní tyče (připomínka uživatele 2026-12-25): pevná = profil z knihovny projektu (jinak ovál
// 15 × 30) tažený přes přihrádku a na koncích držáky (rozety), výsuvná = lišta pod deskou, pod ní vodicí tyč
// mezi čely výsuvu. Tvar profilu se čte živě z projektu, takže jeho úprava se hned projeví ve všech skříních;
// kopie v tyči (základ 21) drží jen jméno a obalový rozměr. Průřez leží jako v editoru profilů: x profilu do
// hloubky skříně (čelo vlevo, záda vpravo), y nahoru; obal profilu = kvádr tyče (rails.ts).
import { intersectPolys, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { simplifyRing } from '../hidden-lines/simplify.ts';
import type { Model } from '../model/types.ts';
import { isEmptyContour, ringPolygon } from '../profile/contour.ts';
import { paramContour } from '../profile/param.ts';
import { profileContour } from '../profile/profile.ts';
import type { Contour } from '../profile/types.ts';
import type { LocalBox } from './frame.ts';
import { RAIL_GAP, type CabinetRail } from './rails.ts';

/** Kus tyče: průřez kolmo na osu tažení a rozsah po ose (mm soustavy skříně). */
export interface RailPiece {
  readonly part: 'rod' | 'holder' | 'track' | 'cap';
  /** Osa tažení: x = pevná tyč (průřez hloubka × výška), y = výsuvná (průřez šířka × výška). */
  readonly axis: 'x' | 'y';
  readonly from: number;
  readonly to: number;
  readonly section: PlanePolygon;
}

/** Držák: tloušťka a přesah kolem profilu (aspoň; u velkého profilu čtvrtina jeho menší strany). */
const HOLDER_T = 5;
const HOLDER_EDGE = 8;
/** Výsuvná: výška lišty, průměr vodicí tyče, šířka a tloušťka čela výsuvu. */
const TRACK_H = 16;
const ROD_D = 16;
const CAP = { w: 24, t: 5 };

/** Odchylka obrysu (mm): kruh Ø 25 z ~30 místo 120 dílků, tah tyče v editoru se nezpomalí. */
const TOL = 0.05;
const ringOf = (c: Contour) => simplifyRing(ringPolygon(c), TOL);

/** Obrys na místě: levý dolní roh obalu do bodu `at`. */
function placed(c: Contour, at: Vec2): PlanePolygon {
  const outer = ringOf(c);
  const x0 = Math.min(...outer.map((p) => p.x));
  const y0 = Math.min(...outer.map((p) => p.y));
  const move = (r: readonly Vec2[]) => r.map((p) => ({ x: p.x - x0 + at.x, y: p.y - y0 + at.y }));
  return { outer: move(outer), holes: (c.holes ?? []).map((h) => move(ringOf(h))) };
}

/** Obrys profilu tyče; profil, který v projektu není, nahradí obdélník jeho kopie. */
function rodContour(m: Model | undefined, r: CabinetRail): Contour {
  const oval = () => paramContour('oval', { b: r.box.dy, h: r.box.dz });
  if (!r.profile) return oval();
  const def = m?.profiles[r.profile.id];
  if (!def) return paramContour('rect', { b: r.box.dy, h: r.box.dz });
  const c = profileContour(def);
  return isEmptyContour(c) ? oval() : c;
}

function fixedPieces(m: Model | undefined, r: CabinetRail): RailPiece[] {
  const k = r.box;
  const e = Math.max(HOLDER_EDGE, Math.min(k.dy, k.dz) / 4);
  const plate = placed(paramContour('oval', { b: k.dy + 2 * e, h: k.dz + 2 * e }), {
    x: k.y - e,
    y: k.z - e,
  });
  // Tyč těsně pod deskou: držák končí u ní.
  const [z0, z1] = r.room;
  const cut = k.z - e < z0 || k.z + k.dz + e > z1;
  const room = { outer: rect(k.y - e - 1, z0, k.y + k.dy + e + 1, z1), holes: [] };
  const holder = (cut && intersectPolys([plate], [room])[0]) || plate;
  const [a, b] = [k.x - RAIL_GAP, k.x + k.dx + RAIL_GAP];
  // Konec tyče sedí v držáku, kreslí se mezi líci držáků.
  const rod = placed(rodContour(m, r), { x: k.y, y: k.z });
  return [
    { part: 'rod', axis: 'x', from: a + HOLDER_T, to: b - HOLDER_T, section: rod },
    { part: 'holder', axis: 'x', from: a, to: a + HOLDER_T, section: holder },
    { part: 'holder', axis: 'x', from: b - HOLDER_T, to: b, section: holder },
  ];
}

function pulloutPieces(r: CabinetRail): RailPiece[] {
  const k = r.box;
  const xc = k.x + k.dx / 2;
  const [y0, y1, under] = [k.y, k.y + k.dy, k.z + k.dz - TRACK_H];
  const box = (x0: number, x1: number, z0: number, z1: number) => ({
    outer: rect(x0, z0, x1, z1),
    holes: [],
  });
  const cap = box(xc - CAP.w / 2, xc + CAP.w / 2, k.z, under);
  const rod = placed(paramContour('round', { d: ROD_D }), { x: xc - ROD_D / 2, y: k.z + 4 });
  return [
    { part: 'track', axis: 'y', from: y0, to: y1, section: box(k.x, k.x + k.dx, under, k.z + k.dz) },
    { part: 'rod', axis: 'y', from: y0 + CAP.t, to: y1 - CAP.t, section: rod },
    { part: 'cap', axis: 'y', from: y1 - CAP.t, to: y1, section: cap },
    { part: 'cap', axis: 'y', from: y0, to: y0 + CAP.t, section: cap },
  ];
}

/** Kusy tyče od zadního k přednímu (kresba zepředu je překrývá v tomto pořadí). */
export const railPieces = (m: Model | undefined, r: CabinetRail): RailPiece[] =>
  r.kind === 'fixed' ? fixedPieces(m, r) : pulloutPieces(r);

/** Obal kusu v soustavě skříně. */
export function railPieceBox(p: RailPiece): LocalBox {
  const us = p.section.outer.map((q) => q.x);
  const zs = p.section.outer.map((q) => q.y);
  const [u, z] = [Math.min(...us), Math.min(...zs)];
  const [du, dz, len] = [Math.max(...us) - u, Math.max(...zs) - z, p.to - p.from];
  return p.axis === 'x'
    ? { x: p.from, y: u, z, dx: len, dy: du, dz }
    : { x: u, y: p.from, z, dx: du, dy: len, dz };
}
