// Tvar průřezu typu trámu (K3 – knihovna profilů, zadání koordinátora 2026-11-29; Revit / Archicad: profil
// nosníku z knihovny, IFC IfcRectangleProfileDef / IfcRectangleHollowProfileDef / IfcIShapeProfileDef /
// IfcUShapeProfileDef / IfcLShapeProfileDef). Rozměry b × h jsou šířka a výška typu, tloušťky jsou u tvaru.
// Průřez se skládá z konvexních obdélníků (části) – z nich řez, 3D, objem; obrys pro kresbu = jejich sjednocení.
// Souřadnice průřezu: x = 0…b od pravého boku k levému (při pohledu od začátku ke konci; = osa X profilu IFC),
// y = 0…h od spodu. Stojina U a svislé rameno L leží na x = 0 (jako IfcUShapeProfileDef / IfcLShapeProfileDef).
import type { Vec2 } from '../geometry/index.ts';
import { rect, union, type PlanePolygon } from '../covering/polygon.ts';
import type { Material } from '../material/types.ts';

export type BeamProfile =
  /** Plný obdélník (řezivo, lepené dřevo, plný ocelový profil). */
  | { readonly kind: 'rect' }
  /** Uzavřený obdélníkový profil (jekl, ČSN EN 10219): tloušťka stěny. */
  | { readonly kind: 'rhs'; readonly t: number }
  /** I profil (IPE, HEA…): tloušťka stojiny a pásnic. */
  | { readonly kind: 'ipe'; readonly tw: number; readonly tf: number }
  /** U profil (UPE, UPN): stojina na x = 0, pásnice k +x. */
  | { readonly kind: 'u'; readonly tw: number; readonly tf: number }
  /** L profil (úhelník): svislé rameno na x = 0, vodorovné dole, tloušťka ramen. */
  | { readonly kind: 'l'; readonly t: number };
export type BeamProfileKind = BeamProfile['kind'];
export const BEAM_PROFILE_KINDS: readonly BeamProfileKind[] = ['rect', 'rhs', 'ipe', 'u', 'l'];
export const BEAM_PROFILE_NAMES: Readonly<Record<BeamProfileKind, string>> = {
  rect: 'obdélník (plný)',
  rhs: 'jekl (uzavřený obdélník)',
  ipe: 'I profil (IPE)',
  u: 'U profil',
  l: 'L profil (úhelník)',
};
export const RECT_PROFILE: BeamProfile = { kind: 'rect' };

/** Obdélník průřezu [x0, y0, x1, y1] (mm). */
export type ProfilePart = readonly [number, number, number, number];

/** Tloušťky omezené rozměry (nesmyslná data nespadnou do záporné plochy). */
const clampT = (t: number, max: number) => Math.max(1, Math.min(t, max));

/** Konvexní části průřezu b × h. */
export function profileParts(p: BeamProfile | undefined, b: number, h: number): ProfilePart[] {
  if (!p || p.kind === 'rect') return [[0, 0, b, h]];
  if (p.kind === 'rhs') {
    const t = clampT(p.t, Math.min(b, h) / 2 - 0.5);
    return [
      [0, 0, b, t],
      [0, h - t, b, h],
      [0, t, t, h - t],
      [b - t, t, b, h - t],
    ];
  }
  if (p.kind === 'ipe') {
    const tf = clampT(p.tf, h / 2 - 0.5);
    const tw = clampT(p.tw, b);
    const x0 = (b - tw) / 2;
    return [
      [0, 0, b, tf],
      [0, h - tf, b, h],
      [x0, tf, x0 + tw, h - tf],
    ];
  }
  if (p.kind === 'u') {
    const tf = clampT(p.tf, h / 2 - 0.5);
    const tw = clampT(p.tw, b);
    return [
      [0, 0, tw, h],
      [tw, 0, b, tf],
      [tw, h - tf, b, h],
    ];
  }
  const t = clampT(p.t, Math.min(b, h));
  return [
    [0, 0, t, h],
    [t, 0, b, t],
  ];
}

/** Plocha průřezu (mm²). */
export const profileArea = (p: BeamProfile | undefined, b: number, h: number): number =>
  profileParts(p, b, h).reduce((s, [x0, y0, x1, y1]) => s + (x1 - x0) * (y1 - y0), 0);

/** Obrys průřezu b × h = sjednocení jeho částí (jekl s dírou); stejně vznikne řez trámem (section.ts beamCut). */
export const profileShape = (p: BeamProfile | undefined, b: number, h: number): PlanePolygon[] =>
  union(
    [],
    profileParts(p, b, h).map(([x0, y0, x1, y1]): Vec2[] => rect(x0, y0, x1, y1)),
  );

/** Popis rozměrů pro editor a výkaz: „IPE 160“, „jekl 100/100/5“, „80/160“. */
export function profileLabel(p: BeamProfile | undefined, b: number, h: number): string {
  if (!p || p.kind === 'rect') return `${b}/${h}`;
  if (p.kind === 'rhs') return `jekl ${b}/${h}/${p.t}`;
  if (p.kind === 'ipe') return `I ${h} (${b} × ${h}, tw ${p.tw}, tf ${p.tf})`;
  if (p.kind === 'u') return `U ${h} (${b} × ${h}, tw ${p.tw}, tf ${p.tf})`;
  return `L ${b}×${h}×${p.t}`;
}

/** Ocelový profil (jiná kresba řezu, hustota oceli). */
export const isSteelProfile = (p: BeamProfile | undefined): boolean => !!p && p.kind !== 'rect';

/**
 * Objemová hmotnost materiálu (kg/m³) pro hmotnost ve výkazu: rostlé dřevo C24 420 (ČSN EN 338, průměrná),
 * ocel 7850 (ČSN EN 1993-1-1), jinak podle kategorie materiálu.
 */
export function densityOf(m: Material | undefined): number {
  if (!m) return 500;
  if (m.category === 'Kov') return 7850;
  if (m.category === 'Dřevo') return 420;
  if (m.category === 'Beton a potěry') return 2500;
  return 1000;
}
