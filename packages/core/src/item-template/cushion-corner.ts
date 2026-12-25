// Zaoblené rohy měkkého povrchu (STAV-nabytek-atyp / panel 1): roh líce se ze čtverce stáhne do čtvrtkruhu. Hloubka
// prošití se dál bere v původních souřadnicích, takže vzor se v rohu jen ohne a švy zůstanou celé.
import type { Vec2 } from '../geometry/index.ts';

interface CornerSize {
  readonly w: number;
  readonly h: number;
  readonly radius: number;
  /** Poloměr rohů při pohledu na líc; nejvýš zaoblení hran = roh drží jen ono. */
  readonly corner: number;
}

/** Má líc vlastní zaoblení rohů (větší než zaoblení hran)? */
export const hasCorner = (s: CornerSize): boolean => s.corner > s.radius + 0.01;

/** Dílků čtvrtkruhu rohu na každé straně úhlopříčky. */
const PARTS = 5;

/** Čáry sítě navíc od kraje `r` po konec rohu: po obvodu rohu vyjdou stejné úhly. */
export const cornerLines = (r: number, corner: number): number[] =>
  corner > r + 0.01
    ? Array.from({ length: PARTS + 1 }, (_, k) => {
        const a = ((PARTS - k) * Math.PI) / 4 / PARTS;
        return corner - (corner - r) * Math.tan(a);
      })
    : [r];

const TOL = 1e-6;

/** Střed rohu, ke kterému bod patří; null = mimo rohy. */
function centreOf(s: CornerSize, p: Vec2): Vec2 | null {
  if (!hasCorner(s)) return null;
  const c = s.corner;
  const x = p.x <= c + TOL ? c : p.x >= s.w - c - TOL ? s.w - c : null;
  const y = p.y <= c + TOL ? c : p.y >= s.h - c - TOL ? s.h - c : null;
  return x === null || y === null ? null : { x, y };
}

/** Bod líce se zaoblenými rohy a směr ven v rohu; mimo roh beze změny. */
export function inCorner(s: CornerSize, p: Vec2): { p: Vec2; dir?: Vec2 } {
  const c = centreOf(s, p);
  if (!c) return { p };
  const [dx, dy] = [p.x - c.x, p.y - c.y];
  const far = Math.hypot(dx, dy);
  if (far < TOL) return { p };
  // Čtverec kolem středu rohu přejde na kruh: vzdálenost od středu = vzdálenost strany čtverce.
  const k = Math.max(Math.abs(dx), Math.abs(dy)) / far;
  return { p: { x: c.x + dx * k, y: c.y + dy * k }, dir: { x: dx / far, y: dy / far } };
}

/** O kolik je obvod a plocha se zaoblenými rohy menší než obdélník. */
export const cornerSaving = (corner: number) => ({
  length: (8 - 2 * Math.PI) * corner,
  area: (4 - Math.PI) * corner * corner,
});
