// Grafické soubory projektu (navrh-atyp-nabytek-2 3.12, atyp A6): nahrané logo pro grafiku na dílci. SVG se při nahrání
// převede na plochy s barvou a původní text se zahodí, takže v projektu nikdy není nic, co by šlo spustit nebo co by
// odkazovalo ven. PNG zůstává jako ověřený obrázek.
import type { Id } from '../ids/index.ts';

/** Plocha jedné barvy: první obrys vnější, další díry; [x0, y0, x1, y1…], y nahoru. */
export interface ArtShape {
  /** Barva #rrggbb. */
  readonly color: string;
  readonly rings: readonly (readonly number[])[];
}

/** Kresba z ploch: šířka × výška a plochy v těch jednotkách, počátek vlevo dole. */
export interface Art {
  readonly width: number;
  readonly height: number;
  readonly shapes: readonly ArtShape[];
}

interface AssetBase {
  readonly id: Id;
  /** Název souboru (jde do výpisu). */
  readonly name: string;
}
export interface ShapesAsset extends AssetBase, Art {
  readonly kind: 'shapes';
}
export interface PngAsset extends AssetBase {
  readonly kind: 'png';
  /** Rozměr obrázku v bodech. */
  readonly width: number;
  readonly height: number;
  /** `data:image/png;base64,…` */
  readonly data: string;
}
export type Asset = ShapesAsset | PngAsset;

/** Největší nahraný soubor (navrh-atyp-nabytek-2 3.12). */
export const ASSET_MAX_BYTES = 1024 * 1024;
/** Největší strana obrázku v bodech – víc grafická karta slabšího počítače neunese. */
export const PNG_MAX_SIDE = 4096;
/** Nejvíc prvků a bodů kresby SVG. */
export const SVG_MAX_NODES = 20_000;
export const SVG_MAX_POINTS = 40_000;
/** Šířka kresby po převodu; body se ukládají na setiny. */
export const ART_WIDTH = 1000;

/** Soubor nejde použít; text je hláška pro uživatele. */
export class AssetError extends Error {}
export const refuse = (why: string): never => {
  throw new AssetError(why);
};
