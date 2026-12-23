// Označení oken a dveří v popisce (pokyn uživatele 2026-11-30): O01, O02… u oken, D01… u dveří. Číslo se
// přidělí při vložení podle pořadí v projektu (nejmenší volné) a uloží se u instance; jde přepsat
// (opening.setTag, kontrola duplicit) a hromadně přečíslovat (opening.renumberTags). Starší okna bez
// uloženého označení dostanou číslo podle pořadí přidání (bez migrace).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putOpenings } from '../model/update.ts';
import type { Opening } from '../opening/types.ts';
import type { WindowKind } from './types.ts';

export const TAG_PREFIX: Readonly<Record<WindowKind, string>> = { window: 'O', door: 'D' };

export const formatTag = (kind: WindowKind, n: number): string =>
  `${TAG_PREFIX[kind]}${String(n).padStart(2, '0')}`;

/** Druh výplně otvoru (okno / dveře), nebo null (prázdný otvor). */
export function fillKind(model: Model, o: Opening): WindowKind | null {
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
 * Vloží kopie otvorů; kopie okna nebo dveří dostane vlastní označení – nejmenší volné číslo (revize 16-1).
 * Označení je v projektu jedinečné, převzaté by bylo ve výkrese i ve výpisu dvakrát (jako Mark v Revitu).
 */
export function putOpeningCopies(model: Model, copies: readonly Opening[]): Model {
  const fresh = new Set(copies.map((o) => o.id));
  const used = new Set(
    [...allTags(model), ...roofTags(model)].flatMap(([id, tag]) => (fresh.has(id) ? [] : [tag])),
  );
  const next: Record<WindowKind, number> = { window: 1, door: 1 };
  const tagged = copies.map((o) => {
    const kind = fillKind(model, o);
    if (!kind || !o.fill) return o;
    while (used.has(formatTag(kind, next[kind]))) next[kind]++;
    const tag = formatTag(kind, next[kind]++);
    used.add(tag);
    return { ...o, fill: { ...o.fill, tag } };
  });
  return putOpenings(model, tagged);
}
