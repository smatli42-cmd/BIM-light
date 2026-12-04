// Všechna tělesa schodiště pro 3D, řez a IFC: nosná konstrukce a stupně (solids.ts) a podpory s patkami
// (supports.ts, S5a). Sloupek se počítá z těles konstrukce (vršek na jejich spodním líci).
import type { Model } from '../model/types.ts';
import { stairGeometry, type StairGeometry } from './geometry.ts';
import { stairSolids, type StairSolid } from './solids.ts';
import { supportSolids } from './supports.ts';
import type { Stair } from './types.ts';

export function stairAllSolidsOf(model: Model, s: Stair, g: StairGeometry): StairSolid[] {
  const body = stairSolids(g, s.width);
  return [...body, ...supportSolids(model, s, g, body)];
}

/** Tělesa schodiště včetně podpor; schodiště, které nejde spočítat, nemá žádná. */
export function stairAllSolids(model: Model, s: Stair): StairSolid[] {
  const g = stairGeometry(model, s);
  return typeof g === 'string' ? [] : stairAllSolidsOf(model, s, g);
}
