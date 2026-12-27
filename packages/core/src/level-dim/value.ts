// Hodnota výškové kóty z modelu (asociativita): úroveň podlaží, nebo horní / spodní hrana stěny či desky.
// Zápis podle ČSN 01 3420: metry na 3 desetinná místa s desetinnou čárkou, bez jednotky; ±0,000, nad nulou
// „+“, pod nulou „-“. Absolutní kóta: nadmořská výška Bpv z georeference (základ 17) „250,850 m n. m.“
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { beamAxis, beamSolid } from '../beam/geometry.ts';
import type { Beam } from '../beam/types.ts';

/** Úroveň trámu (K3): horní / spodní hrana tělesa (nejvyšší / nejnižší bod), osa = střed osy. */
function beamLevel(model: Model, b: Beam, edge: 'top' | 'bottom' | 'axis'): number | null {
  if (edge === 'axis') {
    const ax = beamAxis(model, b);
    return Math.round(((ax.a.z + ax.b.z) / 2) * 10) / 10;
  }
  const zs = beamSolid(model, b)
    .faces.flat()
    .map((p) => p.z);
  // Zakončení k prvku na druhé straně odřízne celý trám: hranu nemá, kóta na ní nemá hodnotu (RD-60).
  if (!zs.length) return null;
  const z = edge === 'top' ? Math.max(...zs) : Math.min(...zs);
  return Math.round(z * 10) / 10;
}
import { seaLevelText, type LevelFormat } from './format.ts';
import type { LevelRef } from './types.ts';
import { groundZ } from '../terrain/drawing/ground-z.ts';
import { markZ } from './rt-source.ts';
import { openingLevels } from '../opening/geometry.ts';
import { getWall } from '../wall/queries.ts';
import { draftDimPoints } from '../drafting/dim-points.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { openingClearHeight } from '../dimension/opening-text.ts';
import { layerZ, type LevelAt } from './layers.ts';
import { slopedBoundsFromTop } from '../flat-roof/level.ts';
import { stairLandingLevel } from '../stair/levels.ts';
import { boardZ } from '../cabinet/board-refs.ts';
import { boardPointZ } from '../cabinet/board-points.ts';
import { ceilingLevelZ } from '../ceiling-sheet/refs.ts';
import { itemSolids } from '../item/solids.ts';
import { worktopSolids } from '../worktop/solids.ts';

/** Horní / spodní hrana předmětu nebo pracovní desky (kóty výšek ve výkresu kusu). */
function furnitureLevel(model: Model, ref: Extract<LevelRef, { kind: 'edge' }>): number | null {
  const [it, w] = [model.items?.[ref.elementId], model.worktops?.[ref.elementId]];
  const solids = it ? itemSolids(model, it) : w ? worktopSolids(model, w) : [];
  const zs = solids.flatMap((x) => x.faces.flat().map((p) => p.z));
  if (!zs.length || ref.edge === 'axis') return null;
  return Math.round((ref.edge === 'top' ? Math.max(...zs) : Math.min(...zs)) * 10) / 10;
}

/** Parapet / nadpraží otvoru nad ±0,000; nadpraží v nejužším místě (bezrámové okno), jako výška u kóty šířky. */
function openingLevel(model: Model, id: string, edge: 'sill' | 'head'): number | null {
  const o = model.openings[id];
  const host = o && model.elements[o.hostId];
  if (!o || !host) return null;
  const bottom = openingLevels(model, o, getWall(model, o.hostId)).bottom;
  return edge === 'sill' ? bottom : bottom + openingClearHeight(model, o);
}

/**
 * Výška kótované úrovně nad ±0,000 (mm); null = odkaz už neplatí (prvek smazán). `at` = místo na výkrese
 * řezu – potřebuje ho jen hranice vrstev šikmé střechy.
 */
export function levelZ(model: Model, ref: LevelRef, at?: LevelAt): number | null {
  if (ref.kind === 'layer') return layerZ(model, ref.elementId, ref.boundary, at);
  if (ref.kind === 'storey') return model.storeys[ref.storeyId]?.elevation ?? null;
  if (ref.kind === 'terrain') return ref.z;
  if (ref.kind === 'terrainMark') {
    const mark = model.planLevelDims[ref.planLevelDimId];
    return mark?.marker === 'circle' ? markZ(model, mark, ref.which) : null;
  }
  // Kóta na čáře terénu: výška v místě praporku; v půdorysu nemá smysl.
  if (ref.kind === 'ground') return at && 's' in at ? groundLevelAt(model, at) : null;
  if (ref.kind === 'opening') return openingLevel(model, ref.openingId, ref.edge);
  if (ref.kind === 'draft') return draftPoint(model, ref.draftId, ref.vertex)?.y ?? null;
  if (ref.kind === 'board')
    return ref.edge === 'point'
      ? boardPointZ(model, ref.cabinetId, ref.boardId, ref.vertex ?? 0)
      : boardZ(model, ref.cabinetId, ref.boardId, ref.edge);
  if (ref.kind === 'ceiling' || ref.kind === 'ceilingDetail') return ceilingLevelZ(model, ref);
  if (ref.kind === 'stair') return stairLandingLevel(model, ref.stairId, ref.zone, ref.rough === true);
  const el = model.elements[ref.elementId];
  if (!el) return furnitureLevel(model, ref);
  if (el.category === 'beam') return beamLevel(model, el, ref.edge);
  if (ref.edge === 'axis') return null;
  if (el.category === 'slab') {
    // Deska se spádem: výška v místě kóty (plocha-strecha P1).
    const sloped = slopedBoundsFromTop(model, el, at);
    const z = sloped && (ref.edge === 'top' ? sloped[0] : sloped.at(-1));
    if (z !== undefined && z !== null) return Math.round(z * 10) / 10;
    const lv = slabLevels(model, el);
    return ref.edge === 'top' ? lv.top : lv.bottom;
  }
  if (el.category === 'roof') return null;
  const h = wallHeight(model, el);
  return ref.edge === 'top' ? h.top : h.bottom;
}

function groundLevelAt(model: Model, at: Extract<LevelAt, { s: unknown }>): number | null {
  const z = groundZ(model, at.s.id, at.u);
  return z === null ? null : Math.round(z);
}

/** Bod 2D kresby řezu (souřadnice výkresu u, z); null = kresba neexistuje nebo nepatří řezu. */
export function draftPoint(model: Model, draftId: Id, vertex: number): Vec2 | null {
  const d = model.drafts?.[draftId];
  return d && d.owner.kind === 'section' ? (draftDimPoints(d)[vertex] ?? null) : null;
}

export { elevationText } from './format.ts';

/** Absolutní kóta: nadmořská výška ve výškovém systému Bpv, „250,850 m n. m.“ */
export const absoluteText = (model: Model, z: number, f?: LevelFormat): string =>
  seaLevelText(model.project.georef.elevationBpv * 1000 + z, f);

/** Vztah nuly k Bpv pro razítko a poznámku výkresu: „±0,000 = 250,850 m n. m. Bpv“. */
export const zeroToBpv = (model: Model): string => `±0,000 = ${absoluteText(model, 0)} Bpv`;
