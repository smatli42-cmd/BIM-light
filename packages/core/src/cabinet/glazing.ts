// Prosklená dvířka (navrh-editor-skrine 7.2 bod 3, E4c): vlastnost čela přihrádky `glazing` (jako pant
// a úchytka – platí pro všechna dvířka přihrádky). Rámová: svislé a vodorovné vlysy zvlášť (pokyn uživatele),
// sklo v drážce 8 mm; celoskleněná: dvířka jsou sklo 6 mm na závěsech na sklo. Dílec dvířek zůstává jeden
// (výběr, pant, úchytka); tělesa, kresba a legenda ho rozpadnou na vlysy a sklo – atyp A3c: jako rámový
// styl čela se sklem (front-style.ts, front-style-pieces.ts).
import type { Id } from '../ids/index.ts';
import { frontCellOf } from './front-grid.ts';
import type { Board, Cabinet } from './types.ts';

export type GlassKind = 'clear' | 'satin' | 'smoked' | 'reflective';
export const GLASS_KINDS: readonly GlassKind[] = ['clear', 'satin', 'smoked', 'reflective'];
export const GLASS_NAMES: Readonly<Record<GlassKind, string>> = {
  clear: 'čiré',
  satin: 'satinato',
  smoked: 'kouřové',
  reflective: 'reflexní',
};
/** Klíč materiálu v knihovně podle druhu skla. */
export const GLASS_MATERIAL_KEYS: Readonly<Record<GlassKind, string>> = {
  clear: 'glass',
  satin: 'glass-satin',
  smoked: 'glass-smoked',
  reflective: 'glass-reflective',
};

export interface FrameGlazing {
  readonly kind: 'frame';
  /** Šířka svislých vlysů (mm). */
  readonly stile: number;
  /** Šířka vodorovných vlysů (mm). */
  readonly rail: number;
  readonly glass: GlassKind;
  /** Tloušťka skla (mm, výchozí 4). */
  readonly glassThickness: number;
  /** Materiál skla v projektu (načte příkaz z knihovny podle druhu). */
  readonly materialId?: Id | null;
}

export interface FramelessGlazing {
  readonly kind: 'frameless';
  /** Tloušťka skla (mm, výchozí 6). */
  readonly thickness: number;
  readonly glass: GlassKind;
  readonly materialId?: Id | null;
}

export type CabinetGlazing = FrameGlazing | FramelessGlazing;
export const GLAZING_KINDS = ['frame', 'frameless'] as const;

/** Výchozí rámová a celoskleněná dvířka. */
export const FRAME_DEFAULTS = { stile: 60, rail: 60, glassThickness: 4 } as const;
export const FRAMELESS_THICKNESS = 6;

/** Prosklení dvířek (jen dvířka v přihrádce s `glazing`). */
export function glazingOf(c: Cabinet, b: Board): CabinetGlazing | null {
  if (b.role !== 'door') return null;
  return frontCellOf(c, b)?.glazing ?? null;
}

/** Počet závěsů dvířek podle výšky (zvyklost výrobců: do 900 mm 2, do 1 600 mm 3, do 2 000 mm 4, výš 5). */
export const hingeCount = (height: number) =>
  height <= 900 ? 2 : height <= 1600 ? 3 : height <= 2000 ? 4 : 5;
