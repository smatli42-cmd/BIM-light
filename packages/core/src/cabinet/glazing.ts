// Prosklená dvířka (navrh-editor-skrine 7.2 bod 3, E4c): vlastnost čela přihrádky `glazing` (jako pant
// a úchytka – platí pro všechna dvířka přihrádky). Rámová: svislé a vodorovné vlysy zvlášť (pokyn uživatele),
// sklo v drážce 8 mm; celoskleněná: dvířka jsou sklo 6 mm na závěsech na sklo. Dílec dvířek zůstává jeden
// (výběr, pant, úchytka); tělesa, kresba a legenda ho rozpadnou na vlysy a sklo.
import { nodeAt } from '../panel-grid/edit.ts';
import type { Id } from '../ids/index.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { frontSpacePath } from './fronts.ts';
import { spacesOf } from './spaces.ts';
import type { Board, Cabinet, CabinetSpace } from './types.ts';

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
/** Drážka pro sklo v rámu (sklo = světlost + 2 × drážka). */
export const GLASS_GROOVE = 8;

/** Prosklení dvířek (jen dvířka v přihrádce s `glazing`). */
export function glazingOf(c: Cabinet, b: Board): CabinetGlazing | null {
  if (b.role !== 'door') return null;
  const path = frontSpacePath(b);
  if (!path) return null;
  try {
    const n = nodeAt(spacesOf(c), path);
    return n.kind === 'panel' ? ((n as CabinetSpace).glazing ?? null) : null;
  } catch {
    return null;
  }
}

/** Kus prosklených dvířek: vlys (svislý, vodorovný) nebo sklo. */
export interface GlazedPiece {
  readonly part: 'stile' | 'rail' | 'glass';
  readonly box: LocalBox;
}

/** Vlysy se do dvířek vejdou (světlost aspoň 20 mm v obou směrech). */
export const frameFits = (k: { dx: number; dz: number }, g: FrameGlazing) =>
  k.dx - 2 * g.stile >= 20 && k.dz - 2 * g.rail >= 20;

/** Kusy dvířek v lokální soustavě skříně: vlysy a sklo v ose (sklo jen ve světlosti – drážka je v legendě). */
export function glazedPieces(b: Board, g: CabinetGlazing): GlazedPiece[] {
  const k = boardBox(b);
  if (g.kind === 'frameless') return [{ part: 'glass', box: { ...k, dy: Math.min(g.thickness, k.dy) } }];
  if (!frameFits(k, g)) return [{ part: 'stile', box: k }];
  const { stile: s, rail: r } = g;
  const gt = Math.min(g.glassThickness, k.dy);
  const mid = k.dx - 2 * s;
  return [
    { part: 'stile', box: { ...k, dx: s } },
    { part: 'stile', box: { ...k, x: k.x + k.dx - s, dx: s } },
    { part: 'rail', box: { ...k, x: k.x + s, dx: mid, dz: r } },
    { part: 'rail', box: { ...k, x: k.x + s, z: k.z + k.dz - r, dx: mid, dz: r } },
    {
      part: 'glass',
      box: { x: k.x + s, y: k.y + (k.dy - gt) / 2, z: k.z + r, dx: mid, dy: gt, dz: k.dz - 2 * r },
    },
  ];
}

/** Počet závěsů dvířek podle výšky (zvyklost výrobců: do 900 mm 2, do 1 600 mm 3, do 2 000 mm 4, výš 5). */
export const hingeCount = (height: number) =>
  height <= 900 ? 2 : height <= 1600 ? 3 : height <= 2000 ? 4 : 5;

/** Rozpad prosklených dvířek do legendy: vlysy (materiál dvířek) a sklo (světlost + 2 × drážka). */
export function glazedParts(b: Board, g: CabinetGlazing): Board[] {
  const glassName = `sklo ${GLASS_NAMES[g.glass]}`;
  const mat = g.materialId !== undefined ? { materialId: g.materialId } : {};
  if (g.kind === 'frameless')
    return [
      { ...b, role: 'glass', name: `dvířka celoskleněná, ${glassName}`, thickness: g.thickness, ...mat },
    ];
  const k = boardBox(b);
  if (!frameFits(k, g)) return [b];
  const stile = { ...b, name: 'vlys svislý', length: k.dz, width: g.stile };
  const rail = { ...b, name: 'vlys vodorovný', length: k.dx - 2 * g.stile, width: g.rail };
  const glass: Board = {
    ...b,
    role: 'glass',
    name: glassName,
    length: k.dx - 2 * g.stile + 2 * GLASS_GROOVE,
    width: k.dz - 2 * g.rail + 2 * GLASS_GROOVE,
    thickness: g.glassThickness,
    ...mat,
  };
  return [stile, stile, rail, rail, glass];
}

/** Materiály skla prosklených dvířek skříně (funkce grafiky, výkaz materiálů). */
export function glazingMaterialIds(c: Cabinet): Id[] {
  return c.boards.flatMap((b) => {
    const id = glazingOf(c, b)?.materialId;
    return id ? [id] : [];
  });
}
