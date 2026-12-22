// Obrys kusu nábytku na výkrese, kde popiska leží: půdorys = obrys skříně / předmětu (i natočený), řez a pohled
// = obal průmětu jeho těles (u, z). Podle obrysu se pozná, jestli je kolečko popisky mimo kus.
import { cabinetSolids } from '../cabinet/solids.ts';
import { at } from '../cabinet/section.ts';
import { convexHull } from '../cabinet/sheet-hull.ts';
import type { DraftOwner } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import { itemSolids } from '../item/solids.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { pieceFootprint } from './facts.ts';
import type { PieceOutline } from './tag.ts';

/** Tělesa kusu (skříň nebo předmět). */
export function pieceSolids(m: Model, id: Id) {
  const c = m.cabinets?.[id];
  if (c) return cabinetSolids(m, c);
  const it = m.items?.[id];
  return it ? itemSolids(m, it) : [];
}

function sectionOutline(m: Model, id: Id, s: Section): PieceOutline | null {
  const f = effectiveFrame(m.sectionPresets, s);
  const outline = convexHull(
    pieceSolids(m, id).flatMap((x) => x.faces.flat().map((p) => ({ x: at(f, p).u, y: p.z }))),
  );
  if (outline.length < 3) return null;
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const mid = (v: readonly number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  return { outline, center: { x: mid(xs), y: mid(ys) } };
}

const cache = new WeakMap<Model, Map<string, PieceOutline | null>>();

/** Obrys a střed kusu v souřadnicích vlastníka kresby; null = kus není, nebo výkres není půdorys ani řez. */
export function pieceOutline(m: Model, id: Id, owner: DraftOwner): PieceOutline | null {
  if (owner.kind === 'storey') return pieceFootprint(m, id);
  const s = owner.kind === 'section' ? m.sections[owner.sectionId] : undefined;
  if (!s) return null;
  const byKey = cache.get(m) ?? new Map<string, PieceOutline | null>();
  cache.set(m, byKey);
  const key = `${s.id}|${id}`;
  if (!byKey.has(key)) byKey.set(key, sectionOutline(m, id, s));
  return byKey.get(key) ?? null;
}
