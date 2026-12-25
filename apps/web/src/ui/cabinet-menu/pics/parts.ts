// Obrázky funkcí: styl čela (rámové, prosklené, lamely), úchytka na čele a průřez šatní tyče.
import { arr, D, E, L, n1, R, shine } from './base.ts';

/** Čelo ve zvoleném stylu; pokos nebo čep podle druhu spoje. */
export function frontStyle(kind: string, x = 21, y = 3, w = 34, h = 54): string {
  const a = 6.4;
  const [ix, iy, iw, ih] = [x + a, y + a, w - 2 * a, h - 2 * a];
  if (kind === 'hladke') return R(x, y, w, h, 'nf');
  if (kind === 'celosklo') return R(x, y, w, h, 'gla') + shine(x, y, w, h);
  const miter =
    `M${x} ${y}L${ix} ${iy}M${x + w} ${y}L${ix + iw} ${iy}` +
    `M${x} ${y + h}L${ix} ${iy + ih}M${x + w} ${y + h}L${ix + iw} ${iy + ih}`;
  const tenon = `M${ix} ${y}V${y + h}M${ix + iw} ${y}V${y + h}`;
  let s = R(x, y, w, h, 'nf') + R(ix, iy, iw, ih, kind === 'sklo' ? 'gla' : 'nb');
  s += D(kind === 'cep' ? tenon : miter, 'nl');
  if (kind === 'sklo') s += shine(ix, iy, iw, ih);
  if (kind === 'lamely')
    for (let i = 1; i < 6; i++) s += L(ix + (iw * i) / 6, iy, ix + (iw * i) / 6, iy + ih, 'nl');
  return s;
}

const HANDLES: Readonly<Record<string, () => string>> = {
  madlo: () => R(54, 15, 3.4, 27, 'nf', 1.6) + D('M55.7 17.5h-2.6M55.7 39.5h-2.6', 'nl'),
  knoflik: () => E(55, 24, 4.6, 4.6, 'nf') + E(53.8, 22.6, 1.7, 1.7, 'nt'),
  lista: () => R(8, 6, 60, 5, 'nf') + R(8, 11, 60, 1.6, 'ns'),
  tlacny: () => E(53, 24, 9, 9, 'nda') + E(53, 24, 3.6, 3.6, 'nf') + arr(53, 47, 53, 37, 0),
  bez: () => D('M48 18l12 12M60 18l-12 12', 'nl2'),
  tremen: () => D('M55 16c-9 1-9 25 0 26', 'tube') + E(55, 16, 2.6, 2.6, 'nf') + E(55, 42, 2.6, 2.6, 'nf'),
  knopek: () => R(49, 20, 11, 8, 'nf', 2) + R(52, 28, 5, 3, 'ns'),
};
/** Úchytka na čele. */
export const handleOn = (kind: string) => R(8, 6, 60, 50, 'gf') + (HANDLES[kind]?.() ?? '');

/** Průřez šatní tyče ve skutečném poměru (1 mm = 1,15 bodu). */
export function railSection(kind: string, k = 1.15): string {
  const [x, y] = [38, 32];
  const hook = D(`M38 ${32 - 15 * k - 1}c-9 -9 -15 3 -9 9`, 'hg2');
  const tube = (r: number, c: string) => E(x, y, n1(r * k), n1(r * k), c);
  if (kind === 'oval') return hook + R(x - 7.5 * k, y - 15 * k, 15 * k, 30 * k, 'nf', n1(7.5 * k));
  if (kind === 'kruh') return hook + tube(12.5, 'nf');
  if (kind === 'trubka') return hook + tube(12.5, 'nf') + tube(11, 'hole');
  if (kind === 'jekl')
    return (
      hook +
      R(x - 7.5 * k, y - 15 * k, 15 * k, 30 * k, 'nf', 1.5) +
      R(x - 6 * k, y - 13.5 * k, 12 * k, 27 * k, 'hole', 1)
    );
  return D('M26 46V24c0-9 24-9 24 0v22Z', 'nda') + D('M38 28v12M32 34h12', 'nl2');
}
