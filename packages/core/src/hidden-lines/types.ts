// Čárová kresba 3D těles (3D pohled na výkrese): z trojúhelníků a hran v mm modelu vzniknou viditelné čáry a plochy
// v rovině kresby. Nic tu neví o prvcích, materiálech ani perech – to doplní view-3d-drawing/.
import type { CutPlane3d } from '../view-3d/types.ts';

export type { CutPlane3d };

/** Těleso kresby: uzavřený (nebo aspoň souvislý) povrch jedné barvy. */
export interface LineBody {
  /** Trojúhelníky [x, y, z, …] v mm. */
  readonly mesh: readonly number[];
  /** Vyznačené hrany jako úsečky [x, y, z, x, y, z, …] v mm; bez nich (a bez `keepEdges`) se vezmou zlomy sítě. */
  readonly edges: readonly number[];
  /** Zaoblené hrany: úsečka a normály ploch po obou stranách (12 čísel); mimo obrys. */
  readonly rounded?: readonly number[];
  /** Body schované v jiném dílu – obrys se mezi nimi nekreslí. */
  readonly buried?: readonly number[];
  /** Stejná skupina = jeden kus: spára mezi plochami v jedné rovině se nekreslí. */
  readonly group: string;
  /** Čí těleso je (prvek modelu): čáry ani plochy různých vlastníků se nespojují; bez něj patří všechno jednomu. */
  readonly owner?: string;
  /** Hrany jsou vybrané (dílce skříně, oblý předmět): kreslí se i v rovině stejné skupiny. */
  readonly keepEdges?: boolean;
  /** Průhledné těleso (sklo): nic nezakrývá, v ploše jen zabarví, co je za ním. */
  readonly clear?: boolean;
  /** Povrch na líci jiného tělesa (barva místnosti): jen plocha, žádné čáry a nic nezakrývá. */
  readonly sheet?: boolean;
}

/**
 * Průmět: body [x, y] v jednotkách kresby a hloubka `d` roste od pozorovatele. Hloubka je v rovině kresby lineární
 * i v perspektivě (−1 / vzdálenost), takže zakrývání počítá rovnou v kresbě.
 */
export interface Projector {
  /** Zapíše x, y, d bodu do `out` od místa `at`. */
  readonly put: (x: number, y: number, z: number, out: Float64Array, at: number) => void;
  /** Vzdálenost bodu před kamerou (mm); axonometrie vrací Infinity. */
  readonly front: (x: number, y: number, z: number) => number;
  /** Nejmenší kreslená vzdálenost před kamerou (mm). */
  readonly near: number;
  /** Kosinus mezi směrem pohledu v bodě a normálou n: záporný = plocha je přivrácená, kladný = odvrácená. */
  readonly facing: (p: ArrayLike<number>, i: number, nx: number, ny: number, nz: number) => number;
  /** Tolerance hloubky odpovídající `mm` v hloubce d. */
  readonly slack: (mm: number, d: number) => number;
  /** Velikost `mm` v kresbě v hloubce d. */
  readonly size: (mm: number, d: number) => number;
  /** Rámeček obrazu perspektivy (jednotky kresby); null = bez ořezu. */
  readonly frame: Rect2 | null;
}

export interface Rect2 {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/**
 * Druh čáry: `outline` = obrys (za hranou nic není nebo je vidět dál), `inner` = zlom plochy nebo styk těles, `cut` =
 * obrys řezné plochy, `layer` = hranice vrstev v řezné ploše.
 */
export type LineClass = 'inner' | 'outline' | 'cut' | 'layer';

export interface VisibleLine {
  readonly body: number;
  /** Nárok tělesa na čáru, kterou má i jiný prvek (owner.ts); větší vyhraje. */
  readonly lead: number;
  readonly cls: LineClass;
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
}

/** Viditelná plocha jednoho vlastníka a jedné barvy (`key` = klíč z `fillOf`, `cut` = řezná); díry jsou s obrysem spojené řezem nulové šířky. */
export interface VisibleRegion {
  readonly key: string;
  readonly body: number;
  readonly cut: boolean;
  readonly points: readonly { readonly x: number; readonly y: number }[];
}

export interface LineScene {
  readonly bodies: readonly LineBody[];
  readonly projector: Projector;
  /** Milimetrů kresby na milimetr papíru (měřítko; perspektiva 1). */
  readonly unit: number;
  /** Roviny řezu a ořezu – plochy těles v nich jsou řezné. */
  readonly planes: readonly CutPlane3d[];
  /** Barva plochy tělesa (řezné / pohledové); null = bez výplně. */
  readonly fillOf: (body: number, cut: boolean) => string | null;
  /** Barva plochy `under` (null = papír) viděné přes průhledné těleso. */
  readonly through?: (body: number, under: string | null) => string | null;
}
