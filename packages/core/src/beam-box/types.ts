// Kaslík na trám (navrh-rovny-podhled.md): obložení trámů, které visí pod podhledem, jednou souvislou deskou – čelo,
// dno, čelo. Ukládá se jen, co kaslík obchází a co uživatel změnil; rozměr, strany a skladba se počítají (solve.ts).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ElementBase } from '../model/types.ts';

export type BeamBoxHost =
  /** Trámy vedle sebe (dřevo a ocelové profily); kaslík je obejde společně a jde za nimi. */
  | { readonly kind: 'beams'; readonly beamIds: readonly Id[] }
  /** Místo bez trámu v modelu: osa, vnější šířka a hloubka dna pod podhledem (mm). */
  | {
      readonly kind: 'axis';
      readonly start: Vec2;
      readonly end: Vec2;
      readonly width: number;
      readonly depth: number;
    };

/** Mezera mezi trámem a obložením (mm); vlevo a vpravo ve směru osy prvního trámu. */
export interface BeamBoxGaps {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
}

export const FACE_MODES = ['auto', 'yes', 'no'] as const;
/** Čelo na boku: podle sousedního podhledu, vždy, nebo nikdy. */
export type BeamBoxFace = (typeof FACE_MODES)[number];

export const UP_TO_MODES = ['ceiling', 'slope'] as const;
/** Co dojde k čelu v šikmině, která od kaslíku stoupá: rovný strop protažený z místa, kde šikminu protne, nebo šikmina. */
export type BeamBoxUpTo = (typeof UP_TO_MODES)[number];

/** Ruční šířka části kaslíku, kterou určuje sada trámů v ní. */
export interface BoxPartWidth {
  readonly beamIds: readonly Id[];
  readonly width: number;
}

export interface BeamBox extends Omit<ElementBase, 'typeId'> {
  readonly category: 'ceiling';
  readonly host: BeamBoxHost;
  readonly gaps: BeamBoxGaps;
  /** Vnější šířka zadaná ručně; chybí = podle trámu. */
  readonly width?: number;
  /**
   * Šířka zadaná ručně jen pro část délky, ve které leží právě tyto trámy (kaslík s ocelí jen na kusu trámu); chybějící část
   * je podle trámu. Platí jen bez `width`.
   */
  readonly partWidths?: readonly BoxPartWidth[];
  /** Výška dna nad úrovní podlaží zadaná ručně; chybí = podle trámu. */
  readonly bottom?: number;
  /** Skladba obložení (typ podhledu); chybí = podle sousedního podhledu. */
  readonly typeId?: Id;
  /** Desky místo desek skladby: počet a tloušťka jedné (mm). */
  readonly boards?: { readonly count: number; readonly thickness: number };
  /** Parozábrana za deskami: vlastní materiál, nebo žádná; chybí = jako sousední podhled. */
  readonly vapour?: false | { readonly materialId: Id; readonly thickness: number };
  readonly faces: { readonly left: BeamBoxFace; readonly right: BeamBoxFace };
  /** Strany, kde k čelu dojde šikmina a kaslík z ní vystoupí jen jako schod; chybí = rovný strop. */
  readonly upTo?: { readonly left?: 'slope'; readonly right?: 'slope' };
  /** Odsazení konců od konců trámu (mm, kladné = kratší); chybí = podle trámu a stěn. */
  readonly ends?: { readonly start?: number; readonly end?: number };
}

/** Výchozí mezera kolem trámu (mm) a meze zadání. */
export const BOX_GAP = 10;
export const MAX_BOX_GAP = 500;
export const BOX_WIDTH = { min: 50, max: 3000 } as const;
export const BOX_BOARDS = { count: 4, min: 6, max: 50 } as const;
/** Odchylka trámů, které jdou obejít společně (sinus úhlu), a sklon vodorovného trámu. */
export const BOX_PARALLEL = 0.01;
