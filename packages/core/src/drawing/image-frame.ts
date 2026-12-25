// Umístění obrázku v kresbě: roh vlevo nahoře a směry šířky a výšky po převodu na plátno nebo papír (osa y dolů).
// Obrys obrázku jde od levého dolního rohu proti směru hodin, takže stejný výpočet platí i pro natočený obrázek.
import type { Vec2 } from '../geometry/index.ts';
import type { Primitive } from './primitives.ts';

export interface ImageFrame {
  /** Levý horní roh obrázku. */
  readonly at: Vec2;
  /** Vektor horní hrany (celá šířka) a levé hrany dolů (celá výška). */
  readonly u: Vec2;
  readonly v: Vec2;
  /** Strany v osách: stačí obdélník. */
  readonly straight: boolean;
}

/** Tolerance (v jednotkách výstupu), do které je strana ještě v ose. */
const EPS = 1e-6;

export function imageFrame(
  p: Pick<Extract<Primitive, { kind: 'image' }>, 'polygon'>,
  to: (q: Vec2) => Vec2,
): ImageFrame | null {
  const [sw, se, , nw] = p.polygon.map(to);
  if (!sw || !se || !nw) return null;
  const u = { x: se.x - sw.x, y: se.y - sw.y };
  const v = { x: sw.x - nw.x, y: sw.y - nw.y };
  if (Math.abs(u.x * v.y - u.y * v.x) < EPS) return null;
  const straight = Math.abs(u.y) < EPS * Math.abs(u.x) && Math.abs(v.x) < EPS * Math.abs(v.y);
  return { at: nw, u, v, straight };
}

/** Klíč obrázku v PDF: adresa a za ní barva, na kterou se přebarví. */
export const imageKey = (p: { readonly src: string; readonly tint?: string }): string =>
  p.tint ? `${p.src}#${p.tint}` : p.src;

/** Adresa a barva z klíče. */
export function readImageKey(key: string): { readonly src: string; readonly tint?: string } {
  const m = /^(data:image\/png;.*)#(#[0-9a-f]{6})$/is.exec(key);
  return m ? { src: m[1] as string, tint: m[2] as string } : { src: key };
}
