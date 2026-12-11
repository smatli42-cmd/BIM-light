// Pomocník pro zápis knihovny povrchů. Textury jen odkazem na CC0 (ověřeno 2026-12-11: ambientCG a Poly Haven
// – licence CC0 1.0); barvy podle RAL tam, kde je uvedené `colorRef` (hex je přibližný převod).
import type { Appearance, AppearanceCategory, AppearanceTexture } from '../types.ts';

interface Extra {
  readonly angle?: number;
  readonly colorRef?: string;
  readonly texture?: AppearanceTexture;
}

export const ambientcg = (id: string): AppearanceTexture => ({
  url: `https://ambientcg.com/a/${id}`,
  source: 'ambientCG',
  license: 'CC0',
});

export const polyhaven = (slug: string): AppearanceTexture => ({
  url: `https://polyhaven.com/a/${slug}`,
  source: 'Poly Haven',
  license: 'CC0',
});

/** Povrch kategorie: id bez předpony „povrch.“, název, barva, modelová šrafa (bez „hatch.“), null = jen barva. */
export const make =
  (category: AppearanceCategory) =>
  (slug: string, name: string, color: string, hatch: string | null, extra: Extra = {}): Appearance => ({
    id: `povrch.${slug}`,
    name,
    category,
    color,
    hatchId: hatch ? `hatch.${hatch}` : null,
    angle: extra.angle ?? 0,
    ...(extra.colorRef ? { colorRef: extra.colorRef } : {}),
    ...(extra.texture ? { texture: extra.texture } : {}),
    version: 1,
  });
