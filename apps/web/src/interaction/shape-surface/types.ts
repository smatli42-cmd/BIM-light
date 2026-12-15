// Jedna kreslicí plocha pro malé 2D tvary (navrh-atyp-nabytek-2 3.2, Rozhodl Code 5; standard-rucni-kresleni
// část 3 – plocha dodá jen převod souřadnic, zdroj bodů a příkaz): profil, značka předmětu, později grafika
// na dílci (A6). Co se kreslí, říká „dokument tvarů“ – seznam tvarů, podklad a příkazy, které je zapíšou.
import type { DraftPath, DraftShape, Vec2 } from '@bim-light/core';
import type { DraftToolKind } from '../tools/draft/draft-kinds.ts';

/** Role tvaru: obrys (silně), vnitřní / zakrytá čára, výplň, otvor profilu. */
export type ShapeRole = 'outline' | 'inner' | 'hidden' | 'fill' | 'hole';

export interface ShapeItem {
  readonly path: DraftPath;
  readonly role: ShapeRole;
}

/** Vrchol tvaru: pořadí tvaru v `items()` a pořadí bodu v jeho cestě. */
export interface ShapeVertex {
  readonly item: number;
  readonly index: number;
}

/** Kóta plochy: konce, směr (x vodorovná, y svislá), poloha kótovací čáry a hodnota. */
export interface ShapeDim {
  readonly id: string;
  readonly a: Vec2;
  readonly b: Vec2;
  readonly dir: 'x' | 'y';
  /** Souřadnice kótovací čáry kolmo ke směru (y u vodorovné, x u svislé). */
  readonly at: number;
  readonly value: number;
  /** Celkový rozměr (šířka / výška): nejde smazat. */
  readonly overall?: boolean;
}

/** Nástroj plochy: Výběr, kreslení motorem 2D kresby, Kóta, Bod vložení. */
export type ShapeTool = 'select' | DraftToolKind | 'dim' | 'origin';

export interface ShapeDoc {
  /** Tvary k vykreslení, výběru a přichycení. */
  items(): readonly ShapeItem[];
  /** Podklad (obálka, průmět 3D) – jen k přichycení, slabě. */
  underlay(): readonly (readonly Vec2[])[];
  /** Obdélník pro přiblížení na celek (mm). */
  frame(): { x0: number; y0: number; x1: number; y1: number };
  /** Nástroje kreslení, které dokument přijme. */
  readonly tools: readonly ShapeTool[];
  /** Hotový tvar z motoru kreslení (jeden příkaz = jeden krok Zpět). */
  commit(shape: DraftShape): void;
  /** Smazat tvar (Delete). */
  remove(item: number): void;
  /** Tah vrcholu (úchop vybraného tvaru); chybí = vrcholy se netáhnou. */
  setVertex?(v: ShapeVertex, p: Vec2): void;
  /** Kóty plochy (řídicí); chybí = plocha kóty nemá. */
  dims?(): readonly ShapeDim[];
  addDim?(a: ShapeVertex, b: ShapeVertex, dir: 'x' | 'y', offset: number): void;
  setDim?(id: string, value: number): void;
  deleteDim?(id: string): void;
  /** Bod vložení (osa tažení profilu); chybí = plocha ho nemá. */
  origin?(): Vec2 | null;
  setOrigin?(p: Vec2): void;
}
