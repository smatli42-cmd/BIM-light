// Kdo povrch používá: materiály, typy úprav povrchů a přetřené plochy (navrh-povrchove-srafy 4.6).
import type { Model } from '../../model/types.ts';

type Usage = { materials: number; types: number; faces: number };

/** Použití všech povrchů jedním průchodem modelu (dotaz appearance.list – kontrola rozdílu). */
export function appearanceUsages(model: Model): Map<string, Usage> {
  const out = new Map<string, Usage>();
  const at = (id: string) =>
    out.get(id) ?? (out.set(id, { materials: 0, types: 0, faces: 0 }).get(id) as Usage);
  for (const m of Object.values(model.materials)) if (m.appearanceId) at(m.appearanceId).materials++;
  for (const t of Object.values(model.coveringTypes)) if (t.appearanceId) at(t.appearanceId).types++;
  for (const e of Object.values(model.elements))
    for (const s of Object.values(e.surfaces ?? {})) if (s.appearanceId) at(s.appearanceId).faces++;
  return out;
}

/** Kolik materiálů, typů úprav a přetřených ploch povrch používá. */
export const appearanceUsage = (model: Model, id: string): Usage =>
  appearanceUsages(model).get(id) ?? { materials: 0, types: 0, faces: 0 };
