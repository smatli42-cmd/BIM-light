// Šrafa povrchu s jeho velikostí (Rozhodl Code 24): formát povrchu přebíjí dílec šrafy (obklad 300 × 600),
// měřítko zvětší rozteče čárové šrafy (plech, omítka). Kresba v pohledu, 3D i spárořez úprav povrchu
// berou šrafu jen odsud, takže stejný povrch má všude stejný formát.
import { findHatch } from '../hatch/project.ts';
import { scaleHatch } from '../hatch/scale.ts';
import type { Hatch, HatchModule } from '../hatch/types.ts';
import type { DisplaySettings } from '../style/types.ts';
import type { Appearance } from './types.ts';

const cache = new WeakMap<Appearance, { base: Hatch; out: Hatch }>();

/** Modelová šrafa povrchu ve velikosti povrchu; null = jen barva (bez šrafy nebo šrafa kreslicí). */
export function appearanceHatch(display: DisplaySettings, a: Appearance): Hatch | null {
  const base = a.hatchId ? findHatch(display, a.hatchId) : undefined;
  if (base?.units !== 'model') return null;
  const hit = cache.get(a);
  if (hit?.base === base) return hit.out;
  const out = base.module
    ? a.format
      ? { ...base, module: { ...base.module, ...a.format } }
      : base
    : scaleHatch(base, a.scale ?? 1);
  cache.set(a, { base, out });
  return out;
}

/** Dílec povrchu (formát, spára, vazba); null = povrch nemá šrafu z dílců. */
export const appearanceModule = (display: DisplaySettings, a: Appearance): HatchModule | null =>
  appearanceHatch(display, a)?.module ?? null;
