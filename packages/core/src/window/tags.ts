// Označení oken a dveří v popisce (pokyn uživatele 2026-11-30): O01, O02… u oken, D01… u dveří. Číslo se
// přidělí při vložení podle pořadí v projektu (nejmenší volné) a uloží se u instance; jde přepsat
// (opening.setTag, kontrola duplicit) a hromadně přečíslovat (opening.renumberTags). Starší okna bez
// uloženého označení dostanou číslo podle pořadí přidání (bez migrace).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putOpenings, putSlabOpenings } from '../model/update.ts';
import type { Opening } from '../opening/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { OpeningFill, WindowKind } from './types.ts';

export const TAG_PREFIX: Readonly<Record<WindowKind, string>> = { window: 'O', door: 'D' };

export const formatTag = (kind: WindowKind, n: number): string =>
  `${TAG_PREFIX[kind]}${String(n).padStart(2, '0')}`;

/** Druh výplně otvoru (okno / dveře), nebo null (prázdný otvor). */
export function fillKind(model: Model, o: { readonly fill?: OpeningFill }): WindowKind | null {
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  return t ? t.kind : null;
}

/** Označení všech oken a dveří: uložené, jinak automaticky podle pořadí přidání (nejmenší volné číslo). */
export function allTags(model: Model): Map<Id, string> {
  const out = new Map<Id, string>();
  const ops = Object.values(model.openings);
  const used = new Set(ops.flatMap((o) => (o.fill?.tag ? [o.fill.tag] : [])));
  const next: Record<WindowKind, number> = { window: 1, door: 1 };
  for (const o of ops) {
    const kind = fillKind(model, o);
    if (!kind || !o.fill) continue;
    if (o.fill.tag) {
      out.set(o.id, o.fill.tag);
      continue;
    }
    while (used.has(formatTag(kind, next[kind]))) next[kind]++;
    const tag = formatTag(kind, next[kind]++);
    used.add(tag);
    out.set(o.id, tag);
  }
  return out;
}

export const tagOf = (model: Model, o: Opening): string | null => allTags(model).get(o.id) ?? null;

/** Označení střešních oken (výplň otvoru ve střeše): vždy uložené, sdílejí řadu O s okny ve stěně. */
export const roofTags = (model: Model): Map<Id, string> =>
  new Map(
    Object.values(model.slabOpenings).flatMap((o) => (o.fill?.tag ? [[o.id, o.fill.tag] as const] : [])),
  );

/** Nejmenší volné označení druhu (nové okno / dveře). */
export function nextTag(model: Model, kind: WindowKind): string {
  const used = new Set([...allTags(model).values(), ...roofTags(model).values()]);
  let n = 1;
  while (used.has(formatTag(kind, n))) n++;
  return formatTag(kind, n);
}

/**
 * Kopie s vlastním označením – nejmenší volné číslo (revize 16-1). Označení je v projektu jedinečné, převzaté by
 * bylo ve výkrese i ve výpisu dvakrát (jako Mark v Revitu). `wanted` = označení, které si kopie nechá, je-li volné
 * (vložení z jiného projektu).
 */
function withOwnTags<T extends { readonly id: Id; readonly fill?: OpeningFill }>(
  model: Model,
  copies: readonly T[],
  wanted?: ReadonlyMap<Id, string>,
): T[] {
  const fresh = new Set(copies.map((o) => o.id));
  const used = new Set(
    [...allTags(model), ...roofTags(model)].flatMap(([id, tag]) => (fresh.has(id) ? [] : [tag])),
  );
  const next: Record<WindowKind, number> = { window: 1, door: 1 };
  const kept = new Map<Id, string>();
  for (const { id } of copies) {
    const tag = wanted?.get(id);
    if (!tag || used.has(tag)) continue;
    used.add(tag);
    kept.set(id, tag);
  }
  return copies.map((o) => {
    const kind = fillKind(model, o);
    if (!kind || !o.fill) return o;
    const own = kept.get(o.id);
    if (own) return { ...o, fill: { ...o.fill, tag: own } };
    while (used.has(formatTag(kind, next[kind]))) next[kind]++;
    const tag = formatTag(kind, next[kind]++);
    used.add(tag);
    return { ...o, fill: { ...o.fill, tag } };
  });
}

/** Vloží kopie otvorů ve stěnách (okna a dveře s vlastním označením). */
export const putOpeningCopies = (model: Model, copies: readonly Opening[]): Model =>
  putOpenings(model, withOwnTags(model, copies));

/** Vloží kopie otvorů v deskách a střechách (střešní okna s vlastním označením). */
export const putSlabOpeningCopies = (model: Model, copies: readonly SlabOpening[]): Model =>
  putSlabOpenings(model, withOwnTags(model, copies));

/** Označení oken a dveří vložených z jiného projektu: nechají si své (`wanted`: id → označení), je-li tu volné. */
export function keepTags(model: Model, wanted: ReadonlyMap<Id, string>): Model {
  const all = [...Object.values(model.openings), ...Object.values(model.slabOpenings)];
  const tagged = withOwnTags(
    model,
    all.filter((o) => o.fill && wanted.has(o.id)),
    wanted,
  );
  if (!tagged.length) return model;
  const m = putOpenings(
    model,
    tagged.filter((o): o is Opening => 'hostId' in o),
  );
  return putSlabOpenings(
    m,
    tagged.filter((o): o is SlabOpening => 'hostIds' in o),
  );
}
