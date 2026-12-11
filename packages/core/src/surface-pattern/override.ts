// Přepis plochy prvku (navrh-povrchove-srafy 4.4, P5): přetření jiným materiálem a ruční ukotvení vzoru –
// přepis se zámkem (základ 16), vztažený k automatickému bodu plochy, takže přežije změnu prvku.
// Klíč plochy je logický (základ 14): stěna `ref` / `opp`, deska `top`, střecha `plane:<i>` (okapová hrana).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';

export interface SurfaceOverride {
  /** Přetření; chybí = materiál krajní vrstvy skladby. */
  readonly materialId?: Id;
  /** Posun počátku vzoru vůči automatickému bodu (mm v u, v plochy). */
  readonly origin?: Vec2;
  /** Natočení navíc k natočení materiálu (°). */
  readonly angle?: number;
}

export type SurfaceOverrides = Readonly<Record<string, SurfaceOverride>>;

/** Přepis bez obsahu (prázdný materiál po smazání, nic nenastaveno) se smaže; prázdné `surfaces` také. */
export function cleanSurfaces(s: SurfaceOverrides | undefined): SurfaceOverrides | undefined {
  if (!s) return undefined;
  const out: Record<string, SurfaceOverride> = {};
  for (const [k, v] of Object.entries(s)) {
    const { materialId, ...rest } = v;
    const next: SurfaceOverride = materialId ? { ...rest, materialId } : rest;
    if (Object.keys(next).length) out[k] = next;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Prvek s vyčištěnými přepisy ploch. */
export function withSurfaces<E extends Element>(el: E, s: SurfaceOverrides | undefined): E {
  const { surfaces: _old, ...rest } = el;
  const clean = cleanSurfaces(s);
  return (clean ? { ...rest, surfaces: clean } : rest) as E;
}

/** Model bez prázdných přetření (materiál smazaný bez náhrady). */
export function withoutEmptyPaint(model: Model): Model {
  const bad = Object.values(model.elements).filter((e) =>
    Object.values(e.surfaces ?? {}).some((v) => 'materialId' in v && !v.materialId),
  );
  if (!bad.length) return model;
  const elements = { ...model.elements };
  for (const e of bad) elements[e.id] = withSurfaces(e, e.surfaces);
  return { ...model, elements };
}
