// Obrys kusu nábytku na výkrese, kde popiska leží: půdorys = obrys skříně / předmětu (i natočený), řez a pohled
// = obal průmětu jeho těles (u, z). Podle obrysu se pozná, jestli je kolečko popisky mimo kus.
import { cabinetSolids } from '../cabinet/solids.ts';
import { at } from '../cabinet/section-place.ts';
import { convexHull } from '../cabinet/sheet-hull.ts';
import type { DraftOwner } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import { itemSolids } from '../item/solids.ts';
import type { Model } from '../model/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import { sheetSolids } from '../piece-drawing/turn.ts';
import { effectiveFrame } from '../section/frame.ts';
import { allRoofs } from '../roof/queries.ts';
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
    sheetSolids<{ faces: readonly (readonly Vec3[])[] }>(f, pieceSolids(m, id)).flatMap((x) =>
      x.faces.flat().map((p) => ({ x: at(f, p).u, y: p.z })),
    ),
  );
  if (outline.length < 3) return null;
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const mid = (v: readonly number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  return { outline, center: { x: mid(xs), y: mid(ys) } };
}

/**
 * Záznamy modelu, na kterých průmět kusu bez střechy nezávisí. `followLabels` se ptá po každém příkazu i při
 * tažení, tělesa se proto počítají znovu, jen když se změnilo něco jiného (neznámý záznam = radši přepočítat).
 */
const APART: ReadonlySet<string> = new Set<keyof Model>([
  ...(['elements', 'openings', 'relations', 'rooms', 'dimensions', 'levelDims', 'planLevelDims'] as const),
  ...(['sectionDims', 'wallTags', 'compositionTags', 'drafts', 'groups', 'groupTypes', 'schedules'] as const),
  ...([
    'views',
    'views3d',
    'sections',
    'roomElevations',
    'sheets',
    'slabOpenings',
    'stairs',
    'railings',
  ] as const),
  // Samotný kus je klíčem mezipaměti; ostatní skříně a předměty jeho obrys nemění.
  ...(['cabinets', 'items', 'worktops', 'electroElements', 'electroGroups'] as const),
]);

interface Kept {
  readonly deps: readonly unknown[];
  readonly value: PieceOutline | null;
}

/** Podle kusu a řezu; pod střechou platí jen pro týž model (šikmina kus seřízne). */
const cache = new WeakMap<object, WeakMap<Section, Kept>>();

const depsOf = (m: Model): unknown[] => Object.entries(m).flatMap(([k, v]) => (APART.has(k) ? [] : [v]));

function keptOutline(m: Model, id: Id, s: Section): PieceOutline | null {
  const piece = m.cabinets?.[id] ?? m.items?.[id];
  if (!piece) return null;
  const roofed = allRoofs(m).length > 0;
  const deps = roofed ? [m] : depsOf(m);
  const bySection = cache.get(piece) ?? new WeakMap<Section, Kept>();
  cache.set(piece, bySection);
  const hit = bySection.get(s);
  if (hit && hit.deps.length === deps.length && hit.deps.every((x, i) => x === deps[i])) return hit.value;
  const value = sectionOutline(m, id, s);
  bySection.set(s, { deps, value });
  return value;
}

/** Obrys a střed kusu v souřadnicích vlastníka kresby; null = kus není, nebo výkres není půdorys ani řez. */
export function pieceOutline(m: Model, id: Id, owner: DraftOwner): PieceOutline | null {
  if (owner.kind === 'storey') return pieceFootprint(m, id);
  const s = owner.kind === 'section' ? m.sections[owner.sectionId] : undefined;
  return s ? keptOutline(m, id, s) : null;
}
