// Přepis plochy prvku (navrh-povrchove-srafy 4.4, P5): přetření povrchem z knihovny a ruční ukotvení vzoru –
// přepis se zámkem (základ 16), vztažený k automatickému bodu plochy, takže přežije změnu prvku.
// Klíč plochy je logický (základ 14): stěna `ref` / `opp`, deska `top`, střecha `plane:<i>` (okapová hrana).
import type { Vec2 } from '../geometry/index.ts';
import type { Element, Model } from '../model/types.ts';

export interface SurfaceOverride {
  /** Přetření povrchem z knihovny povrchů; chybí = výchozí povrch materiálu krajní vrstvy. */
  readonly appearanceId?: string;
  /** Posun počátku vzoru vůči automatickému bodu (mm v u, v plochy). */
  readonly origin?: Vec2;
  /** Natočení navíc k natočení materiálu (°). */
  readonly angle?: number;
}

export type SurfaceOverrides = Readonly<Record<string, SurfaceOverride>>;

/** Přepis bez obsahu (prázdný povrch po smazání, nic nenastaveno) se smaže; prázdné `surfaces` také. */
export function cleanSurfaces(s: SurfaceOverrides | undefined): SurfaceOverrides | undefined {
  if (!s) return undefined;
  const out: Record<string, SurfaceOverride> = {};
  for (const [k, v] of Object.entries(s)) {
    const { appearanceId, ...rest } = v;
    const next: SurfaceOverride = appearanceId ? { ...rest, appearanceId } : rest;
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

/** Model s přetřeními přepsanými funkcí (`''` = zrušit přetření; smazání povrchu s náhradou i bez). */
export function mapPaint(model: Model, f: (appearanceId: string) => string): Model {
  const hit = (e: Element) =>
    Object.values(e.surfaces ?? {}).some((v) => v.appearanceId && f(v.appearanceId) !== v.appearanceId);
  const bad = Object.values(model.elements).filter(hit);
  if (!bad.length) return model;
  const elements = { ...model.elements };
  for (const e of bad) {
    const s = Object.fromEntries(
      Object.entries(e.surfaces ?? {}).map(([k, v]) => [
        k,
        v.appearanceId ? { ...v, appearanceId: f(v.appearanceId) } : v,
      ]),
    );
    elements[e.id] = withSurfaces(e, s);
  }
  return { ...model, elements };
}
