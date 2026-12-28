// Dočasné kóty (pokyn uživatele 2026-12-22 „chci je všude“; základ 20, standard ručního kreslení 2.6): jeden
// mechanismus pro každý prvek s obrysem – obrys → odstupy na čtyři strany → posun. Druh prvku se tu nerozlišuje.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { FaceMount } from '../item/mount-types.ts';

/** Strana kusu v jeho vlastních osách: front = čelo, back = záda, left / right při pohledu na čelo. */
export const PIECE_SIDES = ['left', 'right', 'front', 'back'] as const;
export type PieceSide = (typeof PIECE_SIDES)[number];

export const OPPOSITE_SIDE: Readonly<Record<PieceSide, PieceSide>> = {
  left: 'right',
  right: 'left',
  front: 'back',
  back: 'front',
};

/** Část kusu: obrys v půdorysu a výškový rozsah nad ±0 (mm). */
export interface PiecePart {
  readonly outline: readonly Vec2[];
  readonly z0: number;
  readonly z1: number;
}

/** Kus, od kterého se měří: jeden prvek, celá sestava, nebo náhled ještě nevloženého kusu. */
export interface DimPiece {
  readonly storeyId: Id;
  /** Natočení (°): 0 = čelo dolů (−y), jako u skříně i předmětu. */
  readonly angle: number;
  readonly parts: readonly PiecePart[];
  /** Prvky, ke kterým se neměří: kus sám a to, co se s ním pohybuje. */
  readonly own: ReadonlySet<Id>;
  /** Měří se od osy (trám, sloupek): části jsou čáry, dotyk ani překryv měření nezastaví. */
  readonly line?: boolean;
  /** Měří se jen od vnějšího obrysu: co leží mezi částmi (zeď v zrcadle schodiště), nevadí. */
  readonly outer?: boolean;
  /** Uložení na ploše: měří se k hranám plochy a ke kusům na ní. */
  readonly mount?: FaceMount;
}

/** K čemu se měří: líc stěny, sousední nábytek, hrana plochy, na které kus leží, osa trámu, okraj střešní roviny… */
export interface GapTarget {
  readonly kind:
    | 'wall'
    | 'furniture'
    | 'host'
    | 'beam'
    | 'stair'
    | 'slab'
    | 'slabOpening'
    | 'opening'
    | 'roof'
    | 'dormer'
    | 'drain'
    | 'electro'
    | 'railing'
    | 'draft'
    | 'symbol';
  readonly id: Id;
}

/** Hrana s vnější normálou (míří od hmoty ven). */
export interface FacingEdge {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly n: Vec2;
}

export interface Obstacle {
  readonly target: GapTarget;
  readonly edges: readonly FacingEdge[];
  /** Výškový rozsah; null = platí v každé výšce (stěna, plocha, kus na téže ploše). */
  readonly z: readonly [number, number] | null;
  /** Blíž než tolik (mm mezi osami) je přiložený trám (kleština u krokve) – přeskočí se. U plochy 0 = hranu, které se dotýká, měření mine. */
  readonly near?: number;
}

export interface PieceGap {
  readonly side: PieceSide;
  readonly value: number;
  readonly from: Vec2;
  readonly to: Vec2;
  /** Jednotkový směr od kusu k druhému prvku. */
  readonly dir: Vec2;
  readonly other: GapTarget;
  /** O kolik jde kótovací čáru posunout podél strany (levá normála `dir`), aby měřila totéž. */
  readonly span: readonly [number, number];
}
