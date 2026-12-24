// Stěna s více výškovými pásy (základ 10, docs/editor-typu-skladby.md): napojení, otvory i kresba se počítají
// ve vodorovné úrovni, kde má každá stěna právě jeden pás. Úroveň = model, ve kterém jsou stěny s jiným pásem
// než ve výchozí výšce řezu nahrazené kopií se značkou pásu; příčný řez (`wallSection`) si ji přečte. Model bez
// takových stěn se vrací beze změny (týž objekt), takže stěny s jedním pásem počítají přesně jako dosud.
// Jen výpočet, nic se neukládá (základ 4).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { resolveHeight } from '../model/height.ts';
import { bandIndexAt, DEFAULT_CUT_HEIGHT } from './layers.ts';
import { markBand, markedBand } from './band-mark.ts';
import { allWalls } from './queries.ts';
import type { Wall, WallType } from './types.ts';

/** Typ se skutečně různými pásy. */
export const isStacked = (t: WallType | undefined): t is WallType => !!t && t.bands.length > 1;

export const isStackedWall = (m: Model, w: Wall): boolean => isStacked(m.wallTypes[w.typeId]);

const anyStacked = new WeakMap<Model['wallTypes'], boolean>();
const hasStacked = (m: Model): boolean => {
  let hit = anyStacked.get(m.wallTypes);
  if (hit === undefined)
    anyStacked.set(m.wallTypes, (hit = Object.values(m.wallTypes).some((t) => t.bands.length > 1)));
  return hit;
};

/** Pás ve výchozí výšce řezu (1000 mm nad podlažím): kóty, místnosti, poloha oken. */
export const homeBand = (t: WallType, w: Wall): number =>
  bandIndexAt(t, DEFAULT_CUT_HEIGHT - w.height.baseOffset);

/** Pás stěny ve výšce `z` nad ±0,000 (pod spodkem první, nad vrškem poslední). */
export function bandIndexAtLevel(m: Model, w: Wall, z: number): number {
  const t = m.wallTypes[w.typeId];
  return isStacked(t) ? bandIndexAt(t, z - resolveHeight(m, w.height).bottom) : 0;
}

const clones = new WeakMap<Wall, Map<number, Wall>>();

/** Stěna s pevně zvoleným pásem; táž stěna a pás = týž objekt (mezipaměti napojení). */
export function wallAtBand(m: Model, w: Wall, band: number): Wall {
  const t = m.wallTypes[w.typeId];
  if (!isStacked(t) || markedBand(w) === band || (markedBand(w) === undefined && homeBand(t, w) === band))
    return w;
  let of = clones.get(w);
  if (!of) clones.set(w, (of = new Map()));
  let c = of.get(band);
  if (!c) of.set(band, (c = markBand({ ...w }, band)));
  return c;
}

/** Modely v úrovni: podle nich se pozná, že je úroveň už zvolená. */
const levelled = new WeakSet<Model>();
const levels = new WeakMap<Model, Map<string, Model>>();

/** Je model v úrovni (některá stěna má jiný pás než výchozí)? */
export const isLevelled = (m: Model): boolean => levelled.has(m);

function withBands(m: Model, bandOf: (w: Wall) => number): Model {
  if (levelled.has(m) || !hasStacked(m)) return m;
  const swap: [Id, Wall][] = [];
  const key: string[] = [];
  for (const w of allWalls(m)) {
    if (!isStackedWall(m, w)) continue;
    const band = bandOf(w);
    const c = wallAtBand(m, w, band);
    if (c === w) continue;
    swap.push([w.id, c]);
    key.push(`${w.id}:${band}`);
  }
  if (!swap.length) return m;
  let of = levels.get(m);
  if (!of) levels.set(m, (of = new Map()));
  const k = key.join('|');
  let out = of.get(k);
  if (!out) {
    out = { ...m, elements: { ...m.elements, ...Object.fromEntries(swap) } };
    levelled.add(out);
    of.set(k, out);
  }
  return out;
}

/** Model ve výšce `z` nad ±0,000: každá stěna má pás, který v ní leží. */
export function modelAtLevel(m: Model, z: number): Model {
  if (levelled.has(m) || !hasStacked(m)) return m;
  // Stejná výška se ptá pro každou stěnu znovu: stěny se projdou jen poprvé.
  let of = atLevel.get(m);
  if (!of) atLevel.set(m, (of = new Map()));
  let out = of.get(z);
  if (!out) of.set(z, (out = withBands(m, (w) => bandIndexAtLevel(m, w, z))));
  return out;
}
const atLevel = new WeakMap<Model, Map<number, Model>>();

/** Model v rovině řezu půdorysu (`cutPlane` nad podlažím stěny); bez konečné roviny beze změny. */
export function modelAtCut(m: Model, cutPlane = DEFAULT_CUT_HEIGHT): Model {
  if (!Number.isFinite(cutPlane) || cutPlane === DEFAULT_CUT_HEIGHT) return m;
  return withBands(m, (w) => bandIndexAtLevel(m, w, (m.storeys[w.storeyId]?.elevation ?? 0) + cutPlane));
}
