// Tělesa stěn a desek po prvcích s pamětí (nález 55-1). Jádro počítá napojení stěn a uložení stropů pro celý model
// najednou, proto jsou vstupem jeho výsledky pro daný prvek (výškové pásy napojení, výška, výřezy desek a otvorů)
// porovnané hodnotou. Změna mimo stavbu (nábytek, anotace) se pozná podle značky a vstupy se ani nepočítají.
import type { Id } from '../ids/global-id.ts';
import { slabCutsByWalls, wallLayerSlabCuts } from '../junction/slab-wall.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab as SlabElement } from '../slab/types.ts';
import type { GraphicView } from '../view/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import type { Wall } from '../wall/types.ts';
import { copingSolids } from './coping-solids.ts';
import { footingCutters } from './footing-solids.ts';
import { patchLook, patchSolid } from './patches.ts';
import { keepItems, sameData } from './same-data.ts';
import { openingsOn } from './scene-inputs.ts';
import { slabHoles, surfaceOf } from './scene-shown.ts';
import { slabSolids } from './slab-solids.ts';
import { bandCutsOf, wallSolids, type Solid } from './solids.ts';
import { withLook } from './surface.ts';

/** Značka stavu stavby: jiná = v modelu se změnilo něco, na čem stěny a desky mohou záviset. */
export type Stamp = symbol;

interface Entry {
  stamp: Stamp;
  key: readonly unknown[];
  solids: readonly Solid[];
}

/** Tělesa podle id prvku; `key` se počítá, jen když se od posledně změnila stavba. */
export class PartCache {
  private readonly entries = new Map<Id, Entry>();

  take(id: Id, stamp: Stamp, key: () => readonly unknown[], build: () => Solid[]): readonly Solid[] {
    const old = this.entries.get(id);
    if (old?.stamp === stamp) return old.solids;
    const next = key();
    if (old && sameData(old.key, next)) {
      old.stamp = stamp;
      return old.solids;
    }
    const solids = keepItems(old?.solids, build());
    this.entries.set(id, { stamp, key: next, solids });
    return solids;
  }

  /** Objekt, který se vymění s každou změnou vstupů prvku. */
  token(id: Id): unknown {
    return this.entries.get(id)?.key;
  }

  /** Vyřadí prvky, které už v modelu nejsou. */
  prune(m: Model) {
    for (const id of this.entries.keys()) if (!m.elements[id]) this.entries.delete(id);
  }
}

/** Záplaty rekonstrukce u otvorů stěny (probourání, zazdívka) jako barevné bloky. */
function patchesOf(model: Model, view: GraphicView, w: Wall): Solid[] {
  return openingsOn(model, w.id).flatMap((o) => {
    const look = patchLook(model, view, o, w);
    const solid = look ? patchSolid(model, o, w, look) : null;
    return solid ? [solid] : [];
  });
}

/** Tělesa stěny s barvou povrchu, oplechováním a záplatami; `m` = model jen se zobrazenými stěnami. */
export function wallParts(m: Model, view: GraphicView, w: Wall): Solid[] {
  return [
    ...withLook(wallSolids(m, w), surfaceOf(m, view, w)),
    ...copingSolids(m, w),
    ...patchesOf(m, view, w),
  ];
}

/** Vstupy těles stěny. Šikmý vršek a oplechování čtou okolí šířeji – platí jen pro tentýž stav stavby. */
export function wallKey(m: Model, view: GraphicView, w: Wall, stamp: Stamp): unknown[] {
  if (w.roofAttach || w.roofBase || w.coping) return [stamp];
  const bands = wallGeometryBands(m, w);
  // Model úrovně (`model`, `wall`) v klíči není: jeho výsledky pro stěnu jsou geometrie a výřezy.
  const own = bands.map(({ model: _m, wall: _w, ...b }) => b);
  return [
    w,
    surfaceOf(m, view, w),
    wallHeight(m, w),
    own,
    bands.map((b) => b.geometry.layers.map((_, i) => wallLayerSlabCuts(m, w.id, i, b.band))),
    openingsOn(m, w.id),
    [...bandCutsOf(bands).values()].map(({ cutters, fillers }) => [cutters, fillers]),
    patchesOf(m, view, w),
    m.windowTypes,
    m.materials,
  ];
}

export function slabParts(m: Model, view: GraphicView, d: SlabElement): Solid[] {
  return withLook(slabSolids(m, d, slabHoles(m, view, d.id)), surfaceOf(m, view, d));
}

/** Vstupy těles desky; strop napojený na střechu a plochá střecha čtou okolí šířeji. */
export function slabKey(m: Model, view: GraphicView, d: SlabElement, stamp: Stamp): unknown[] {
  if (d.roofJoin || d.slabFunction === 'roof') return [stamp];
  const type = m.slabTypes[d.typeId];
  return [
    d,
    surfaceOf(m, view, d),
    slabLevels(m, d),
    slabHoles(m, view, d.id),
    slabCutsByWalls(m, d.id),
    footingCutters(m, d),
    type && m.compositions[type.compositionId],
    m.materials,
  ];
}
