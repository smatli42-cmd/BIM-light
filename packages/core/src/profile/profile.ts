// Profil jako celek (navrh-atyp-nabytek-2 3.2): obrys z parametrů nebo z kresby, obalový rozměr, bod vložení,
// plocha a popis pro výpis. Kreslený tvar má i řídicí kóty (dims.ts).
import { contourArea, contourBox } from './contour.ts';
import { paramContour, paramLabel } from './param.ts';
import type { Box2, Contour, ProfileDef, ProfileShape } from './types.ts';

/** Obrys profilu (parametrický se spočítá). */
export const shapeContour = (s: ProfileShape): Contour =>
  s.kind === 'param' ? paramContour(s.form, s.dims) : s.contour;

export const profileContour = (p: ProfileDef): Contour => shapeContour(p.shape);

export const profileBox = (p: ProfileDef): Box2 => contourBox(profileContour(p));

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Obalový rozměr (šířka × výška, mm na desetiny). */
export function profileSize(p: ProfileDef): { width: number; height: number } {
  const b = profileBox(p);
  return { width: r1(b.x1 - b.x0), height: r1(b.y1 - b.y0) };
}

/** Bod vložení: uložený, jinak střed obalového obdélníku. */
export function profileOrigin(p: ProfileDef): { x: number; y: number } {
  if (p.origin) return p.origin;
  const b = profileBox(p);
  return { x: r1((b.x0 + b.x1) / 2), y: r1((b.y0 + b.y1) / 2) };
}

/** Plocha průřezu (mm²). */
export const profileFaceArea = (p: ProfileDef): number => contourArea(profileContour(p));

/** Popis tvaru pro výpis a panel: „ovál 30 × 15“, kreslený „tvar 70 × 20“. */
export function profileShapeLabel(p: ProfileDef): string {
  if (p.shape.kind === 'param') return paramLabel(p.shape.form, p.shape.dims);
  const z = profileSize(p);
  return `tvar ${z.width} × ${z.height}`;
}
