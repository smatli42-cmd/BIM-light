// Grafika na dílci (navrh-atyp-nabytek-2 3.12, atyp A6): kování druhu `graphic` s piktogramem, textem nebo nahraným
// logem na kterékoli ploše desky. Poloha se drží od hrany nebo od středu plochy, takže při změně desky zůstane, kde má.
import type { SymbolKey } from '../asset/symbols.ts';
import type { Id } from '../ids/index.ts';

export const GRAPHIC_TECHNIQUES = ['print', 'engrave', 'mill', 'sticker', 'lettering'] as const;
export type GraphicTechnique = (typeof GRAPHIC_TECHNIQUES)[number];

interface TechniqueRule {
  readonly name: string;
  /** Výchozí hloubka do desky, u nalepených písmen jejich tloušťka (mm); chybí = provedení hloubku nemá. */
  readonly depth?: number;
  /** Má barvu (jinak je barva materiál desky). */
  readonly color: boolean;
  /** Jde udělat z obrázku PNG. */
  readonly picture: boolean;
}
export const TECHNIQUES: Readonly<Record<GraphicTechnique, TechniqueRule>> = {
  print: { name: 'potisk', color: true, picture: true },
  engrave: { name: 'gravura', depth: 0.5, color: false, picture: false },
  mill: { name: 'frézování', depth: 3, color: false, picture: false },
  sticker: { name: 'nálepka', color: true, picture: true },
  lettering: { name: 'nalepená písmena', depth: 5, color: true, picture: false },
};
/** Výchozí průměr frézy (mm) a barva textu bez vlastní barvy. */
export const MILL_TOOL = 3;
export const TEXT_COLOR = '#1a1a1a';

export type GraphicSource =
  | { readonly kind: 'symbol'; readonly symbol: SymbolKey }
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'asset'; readonly assetId: Id };

/** Vzdálenost kraje grafiky od kraje plochy, od středu posun středu (doprava a nahoru kladně) při pohledu na plochu. */
export interface GraphicAt {
  readonly x: { readonly from: 'left' | 'center' | 'right'; readonly mm: number };
  readonly y: { readonly from: 'bottom' | 'center' | 'top'; readonly mm: number };
}

export interface CabinetGraphic {
  readonly source: GraphicSource;
  readonly technique: GraphicTechnique;
  readonly at: GraphicAt;
  readonly width: number;
  /** Výška; u textu výška velkých písmen. */
  readonly height: number;
  /** Natočení proti směru hodin při pohledu na plochu (°). */
  readonly angle?: number;
  /** Hloubka (tloušťka písmen) v mm; chybí = výchozí provedení. */
  readonly depth?: number;
  /** Frézování: průměr nástroje (mm); chybí = 3. */
  readonly tool?: number;
  /** Jedna barva #rrggbb; chybí = barvy kresby. */
  readonly color?: string;
}
