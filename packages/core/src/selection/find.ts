// Najít a vybrat (koncepce rozhraní, část 2 B; vzor: Archicad Find & Select): prvky podle kritérií.
// Prázdné kritérium = jakékoli. Výsledek je jen seznam id (výběr drží rozhraní, model se nemění).
import { arcData, type Path } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingsOf } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { ELEMENT_KINDS, rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import { itemsOfKind, itemStorey, type ModelItem } from '../rules/items.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { bandAt, bandThickness, DEFAULT_CUT_HEIGHT } from '../wall/layers.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';

/** Druh prvku z registru (wall, opening, dimension, stair, railing, electro, draft…). */
export type FindCategory = ElementKind;

/** Rozsah čísla (mm); chybějící mez = bez omezení. */
export interface Range {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
}

export interface FindCriteria {
  /** Druhy prvků; prázdné = všechny. */
  readonly categories?: readonly FindCategory[] | undefined;
  /** Podlaží; prázdné = všechna. */
  readonly storeyIds?: readonly Id[] | undefined;
  readonly wallTypeId?: Id | undefined;
  /** Materiál, který je ve skladbě stěny. */
  readonly materialId?: Id | undefined;
  /** Část GlobalId. */
  readonly idContains?: string | undefined;
  /** Část názvu typu stěny. */
  readonly nameContains?: string | undefined;
  /** Jen obloukové (true), nebo jen přímé (false) stěny. */
  readonly curved?: boolean | undefined;
  readonly thickness?: Range | undefined;
  /** Výška prvku (stěna: od spodku po vršek, otvor: výška otvoru). */
  readonly height?: Range | undefined;
  readonly openingWidth?: Range | undefined;
}

export interface FindResult {
  readonly walls: readonly Id[];
  readonly openings: readonly Id[];
  readonly dimensions: readonly Id[];
  /** Ostatní druhy z registru (klíč = druh: stair, railing, room, electro, draft…); prázdné druhy chybí. */
  readonly others: Partial<Record<ElementKind, readonly Id[]>>;
}

const inRange = (v: number, r?: Range) =>
  !r || ((r.min ?? -Infinity) <= v + 1e-6 && v - 1e-6 <= (r.max ?? Infinity));
const has = (text: string, part?: string) => !part || text.toLowerCase().includes(part.toLowerCase());
const isArc = (p: Path) => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9 && arcData(p).radius > 0;
const wants = (c: FindCriteria, k: FindCategory) => !c.categories?.length || c.categories.includes(k);
const onStorey = (c: FindCriteria, storeyId: Id) => !c.storeyIds?.length || c.storeyIds.includes(storeyId);

function wallMatches(m: Model, w: Wall, c: FindCriteria): boolean {
  const type = m.wallTypes[w.typeId];
  if (!onStorey(c, w.storeyId) || !has(w.id, c.idContains) || !has(type?.name ?? '', c.nameContains))
    return false;
  if (c.wallTypeId && w.typeId !== c.wallTypeId) return false;
  if (c.curved !== undefined && isArc(w.path) !== c.curved) return false;
  const band = type ? bandAt(type, DEFAULT_CUT_HEIGHT) : undefined;
  if (c.materialId && !type?.bands.some((b) => b.layers.some((l) => l.materialId === c.materialId)))
    return false;
  if (c.thickness && !(band && inRange(bandThickness(band), c.thickness))) return false;
  return inRange(wallHeight(m, w).height, c.height);
}

function openingMatches(m: Model, o: Opening, c: FindCriteria): boolean {
  if (!onStorey(c, o.storeyId) || !has(o.id, c.idContains)) return false;
  if (c.wallTypeId || c.materialId || c.nameContains || c.curved !== undefined || c.thickness) return false;
  return inRange(o.width, c.openingWidth) && inRange(o.height, c.height);
}

const OWN_LISTS: readonly ElementKind[] = ['wall', 'opening', 'dimension'];

/**
 * Ostatní druhy z registru (revize 41-2): platí pro ně podlaží, část id a část názvu typu (druh bez typu
 * název nesplní); kritéria stěn a otvorů (typ stěny, materiál, rozměry) je vyloučí – jako kóty.
 */
function otherKinds(m: Model, c: FindCriteria, general: boolean): FindResult['others'] {
  const out: Partial<Record<ElementKind, Id[]>> = {};
  if (!general || c.curved !== undefined) return out;
  for (const kind of ELEMENT_KINDS) {
    if (OWN_LISTS.includes(kind) || !wants(c, kind)) continue;
    const typePart = rulesFor(kind).typePart;
    if (c.nameContains && !typePart) continue;
    const types = typePart ? (m[typePart] as Readonly<Record<Id, { name?: string }>>) : {};
    const ids = (itemsOfKind(m, kind) as ModelItem[])
      .filter((it) => {
        const storeyId = itemStorey(m, it);
        if (c.storeyIds?.length && !(storeyId && c.storeyIds.includes(storeyId))) return false;
        const typeId = (it.record as { typeId?: Id }).typeId ?? '';
        return has(it.id, c.idContains) && has(types[typeId]?.name ?? '', c.nameContains);
      })
      .map((it) => it.id);
    if (ids.length) out[kind] = ids;
  }
  return out;
}

/** Prvky, které splňují všechna zadaná kritéria. */
export function findElements(m: Model, c: FindCriteria): FindResult {
  const walls = wants(c, 'wall')
    ? allWalls(m)
        .filter((w) => wallMatches(m, w, c))
        .map((w) => w.id)
    : [];
  const openings = wants(c, 'opening')
    ? allWalls(m).flatMap((w) =>
        openingsOf(m, w.id)
          .filter((o) => openingMatches(m, o, c))
          .map((o) => o.id),
      )
    : [];
  // Kóty nemají typ, materiál ani rozměry: kritéria prvků je vyloučí.
  const onlyDims = !c.wallTypeId && !c.materialId && !c.thickness && !c.height && !c.openingWidth;
  const dimsOk = wants(c, 'dimension') && onlyDims && !c.nameContains && c.curved === undefined;
  const dimensions = dimsOk
    ? Object.values(m.dimensions)
        .filter((d) => onStorey(c, d.storeyId) && has(d.id, c.idContains))
        .map((d) => d.id)
    : [];
  return { walls, openings, dimensions, others: otherKinds(m, c, onlyDims) };
}
