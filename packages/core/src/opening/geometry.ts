// Poloha otvoru počítaná z modelu (základ 4): úsek po stěně, výška nad ±0,000 a vztah k rovině řezu.
import { pathLength } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { Opening } from './types.ts';

/** Rejstřík stěna → otvory podle tabulky otvorů (neměnná, změna otvoru = nová). */
const byHost = new WeakMap<Model['openings'], ReadonlyMap<Id, readonly Opening[]>>();

function hostIndex(openings: Model['openings']): ReadonlyMap<Id, readonly Opening[]> {
  const hit = byHost.get(openings);
  if (hit) return hit;
  const out = new Map<Id, Opening[]>();
  for (const o of Object.values(openings)) {
    const list = out.get(o.hostId);
    if (list) list.push(o);
    else out.set(o.hostId, [o]);
  }
  for (const list of out.values()) list.sort((a, b) => a.offset - b.offset || a.id.localeCompare(b.id));
  byHost.set(openings, out);
  return out;
}

/** Otvory hostitelské stěny seřazené po délce stěny. */
export const openingsOf = (model: Model, wallId: Id): Opening[] => [
  ...(hostIndex(model.openings).get(wallId) ?? []),
];

/** Úsek otvoru po referenční čáře: od `s0` do `s1` (mm od začátku). */
export const openingSpan = (o: Opening): { s0: number; s1: number } => ({
  s0: o.offset,
  s1: o.offset + o.width,
});

/** Spodní a horní hrana otvoru nad ±0,000 (mm). */
export function openingLevels(model: Model, o: Opening, host: Wall): { bottom: number; top: number } {
  const h = resolveHeight(model, host.height);
  const base = h.bottom + o.sill;
  const top = base + o.height;
  return { bottom: base, top: top > h.top - 1 && fullHeight(o, host) ? eavesTop(model, host, top) : top };
}

const fullHeight = (o: Opening, host: Wall) => o.kind === 'through' && !o.fill && !!host.roofAttach;

/**
 * Prázdný otvor přes celou výšku stěny u okapu (přerušení nadezdívky pod čelem vikýře) jde až ke skutečnému vršku pod
 * střechou: šikmina je na vnitřním líci výš než zadaná výška stěny a nad otvorem by zbyl klín zdiva. Štít, který
 * střecha zvedá mnohem výš, takhle otevřít nejde.
 */
function eavesTop(model: Model, host: Wall, top: number): number {
  const h = wallHeight(model, host);
  const rise = (h.roofTop?.max ?? h.flatTop) - h.flatTop;
  return rise > 0 && rise < 2 * wallSection(model, host).thickness ? Math.max(top, h.top) : top;
}

/** Kde otvor leží vůči rovině řezu podlaží: protíná ji, je celý nad, nebo celý pod (výpočet v plan-cut.ts). */
export type CutRelation = 'cut' | 'above' | 'below';

/** Délka referenční čáry hostitele. */
export const hostLength = (wall: Wall): number => pathLength(wall.path);

/** O kolik leží spodek stěny nad úrovní jejího podlaží (odsazení spodku, mm). */
export function wallBaseLift(model: Model, wall: Wall): number {
  return resolveHeight(model, wall.height).bottom - (model.storeys[wall.storeyId]?.elevation ?? 0);
}

/**
 * Parapet od úrovně podlaží jako Sill Height v Revitu (Rozhodl Code okna 52). Uložený `sill` se měří od spodku
 * stěny; navenek (příkazy, dotazy, info box) se ukazuje a zadává tento údaj.
 */
export function sillAboveStorey(model: Model, o: Opening, host: Wall): number {
  return openingLevels(model, o, host).bottom - (model.storeys[o.storeyId]?.elevation ?? 0);
}

/** Uložený parapet (od spodku stěny) z parapetu zadaného od úrovně podlaží. */
export const storedSill = (model: Model, host: Wall, fromStorey: number): number =>
  fromStorey - wallBaseLift(model, host);
