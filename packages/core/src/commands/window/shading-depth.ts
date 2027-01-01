// Hloubka kastlíku při zakládání stínění a změně lamely: zapíše se podle lamely, ale jen tam, kde ji uživatel nezadal.
// Stínění, kterého se příkaz netýká, si nechá, co má (soubory z dřívějška hloubku zapsanou nemají).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putOpenings } from '../../model/update.ts';
import type { Opening } from '../../opening/types.ts';
import { windowTypeInstanceIds } from '../../window/describe.ts';
import { shadingOf } from '../../window/shading/describe.ts';
import { innerDepthOf, newDepth, usualDepth } from '../../window/shading/depth.ts';
import type { ShadingKind, ShadingOptions, WindowShading } from '../../window/shading/types.ts';

interface Change {
  /** Co platilo před příkazem a nastavení typu, ze kterého kus dědí. */
  readonly before: WindowShading | null;
  readonly typed?: WindowShading | undefined;
  /** Hloubka z příkazu: číslo = zadaná, null = výchozí, chybí = nemění se. */
  readonly asked: number | null | undefined;
  /** Hloubka schránky rolety a screenu před příkazem a po něm (počítá se z okna). */
  readonly stack?: () => number | undefined;
  readonly rolled?: (own: ShadingOptions) => number | undefined;
}

/** Hloubka, kterou nikdo nezadal: chybí, nebo je to výchozí hodnota své lamely. */
const isAuto = (kind: ShadingKind | undefined, depth: number | undefined, stack?: () => number | undefined) =>
  depth === undefined || (!!kind && depth === (usualDepth(kind) ?? stack?.()));

export function withDepth(own: ShadingOptions, c: Change): ShadingOptions {
  const kind = own.kind ?? c.typed?.kind;
  if (!kind || typeof c.asked === 'number') return own;
  if (c.asked === undefined && c.before?.kind === kind) return own;
  if (!isAuto(c.before?.kind, own.boxDepth, c.stack)) return own;
  const { boxDepth: _auto, ...rest } = own;
  // Stejná lamela jako typ, nebo hloubka zadaná u typu ručně: kus ji dědí.
  if (c.typed && (c.typed.kind === kind || !isAuto(c.typed.kind, c.typed.boxDepth))) return rest;
  const inherited = c.typed?.boxDepth;
  const depth =
    inherited === undefined ? newDepth(kind) : (usualDepth(kind) ?? c.rolled?.(rest) ?? undefined);
  return depth === undefined ? rest : { ...rest, boxDepth: depth };
}

/** Typ změnil hloubku sám od sebe: kusy s vlastní lamelou si nechají kastlík, jaký měly. */
export function keepPieces(before: Model, after: Model, typeId: Id): Model {
  const kept = windowTypeInstanceIds(before, typeId).flatMap((id): Opening[] => {
    const o = before.openings[id];
    const own = o?.fill?.shading;
    const b = o && own?.kind && own.boxDepth === undefined ? shadingOf(before, o) : null;
    return o?.fill && b
      ? [{ ...o, fill: { ...o.fill, shading: { ...own, boxDepth: innerDepthOf(b) } } }]
      : [];
  });
  return kept.length ? putOpenings(after, kept) : after;
}
