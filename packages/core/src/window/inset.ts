// Obrys otvoru zmenšený o vrstvy v ostění (O1): jiná míra na stranách, nahoře a dole. Oblouk, který na strany navazuje
// tečně (půlkruh), se nahoře posune svisle, takže tloušťka od paty k vrcholu plynule přejde z míry na stranách v horní;
// kde je mezi stranou a obloukem roh, platí horní míra po celém oblouku. Šikmé nadpraží se měří kolmo.
import type { Vec2 } from '../geometry/index.ts';
import type { Inset } from '../reveal/stack.ts';
import { insetConvex, isBottomEdge } from './shape.ts';

/** Hrana skloněná k bokům méně než 20° (sinus) na ně navazuje tečně. */
const TANGENT = 0.34;
/** Rozestup bodů, které by horní hrana nechala za bokem (mm) – počet bodů obrysu se nesmí změnit. */
const STEP = 1e-3;

/** Která část otvoru hrana `i` obrysu (proti směru hodin) je. */
export function edgePart(outline: readonly Vec2[], i: number): 'side' | 'top' | 'bottom' {
  if (isBottomEdge(outline, i)) return 'bottom';
  const [a, b] = [outline[i] as Vec2, outline[(i + 1) % outline.length] as Vec2];
  return Math.abs(a.x - b.x) < 1e-6 ? 'side' : 'top';
}

/** Kolik z hrany míří vzhůru: 1 = vodorovná horní, 0 = svislá. */
const upward = (outline: readonly Vec2[], i: number): number => {
  const [a, b] = [outline[i] as Vec2, outline[(i + 1) % outline.length] as Vec2];
  return (a.x - b.x) / (Math.hypot(b.x - a.x, b.y - a.y) || 1);
};

/** Navazuje horní hrana na strany tečně (půlkruh, elipsa)? */
export const topIsTangent = (outline: readonly Vec2[]): boolean =>
  outline.some((_, i) => edgePart(outline, i) === 'top' && upward(outline, i) < TANGENT);

/** Horní body za bokem (krátké úseky oblouku) přejdou na horní hranu těsně k boku. */
function behindSides(pts: Vec2[], x0: number, x1: number, first: number, last: number): Vec2[] {
  const out = [...pts];
  const pull = (from: number, dir: 1 | -1, x: number) => {
    const past = (q: Vec2) => (dir > 0 ? q.x >= x : q.x <= x);
    let k = from + dir;
    while (k !== last + 1 && k !== first - 1 && past(pts[k] as Vec2)) k += dir;
    if (k === from + dir) return;
    const [a, b] = [pts[k - dir] as Vec2, pts[k] as Vec2];
    for (let i = from; i !== k; i += dir) {
      const at = x - dir * STEP * Math.abs(i - from);
      out[i] = { x: at, y: a.y + ((b.y - a.y) * (at - a.x)) / (b.x - a.x) };
    }
  };
  pull(first, 1, x1);
  pull(last, -1, x0);
  return out;
}

/** Obrys posunutý dovnitř: boky o `side`, nadpraží o `top`, spodní vodorovná hrana o `bottom`. */
export function insetOutline(outline: Vec2[], { side, top, bottom }: Inset): Vec2[] {
  if (side <= 0 && top <= 0 && bottom <= 0) return outline;
  const [xs, zs] = [outline.map((q) => q.x), outline.map((q) => q.y)];
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const most = Math.min(x1 - x0, Math.max(...zs) - Math.min(...zs)) / 2 - 0.5;
  const [d, t, b] = [side, top, bottom].map((v) => Math.min(v, most)) as [number, number, number];
  const tangent = d !== t && topIsTangent(outline);
  const pts = insetConvex(outline, (i) => {
    const part = edgePart(outline, i);
    if (part === 'bottom') return b;
    if (part === 'side' || d === t) return d;
    return tangent ? d + (t - d) * upward(outline, i) : t;
  });
  const heads = outline.flatMap((_, i) => (edgePart(outline, i) === 'top' ? [i] : []));
  const [first, last] = [heads[0], heads.at(-1)];
  if (d === t || tangent || first === undefined || last === undefined) return pts;
  return behindSides(pts, x0 + d, x1 - d, first, last + 1);
}
