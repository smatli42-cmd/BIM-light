// Řada a mřížka stejných kusů na ploše (STAV-nabytek-atyp / panel 6): středy se počítají při pohledu na plochu, ve
// směru s víc kusy je celá řada souměrná podle osy plochy, jinak začíná u původního kusu.
import type { Model } from '../model/types.ts';
import { faceExtent } from './face-edges.ts';
import type { FaceMount } from './mount-types.ts';
import type { Item } from './types.ts';

export interface ArraySpec {
  readonly cols?: number;
  readonly rows?: number;
  /** Rozteč středů [vodorovně, svisle], nebo mezera mezi kusy; chybí = stejné mezery po celé ploše. */
  readonly pitch?: readonly [number, number];
  readonly gap?: readonly [number, number];
  /** Souměrně podle osy plochy (výchozí); false = řada pokračuje od kusu doprava a nahoru. */
  readonly centred?: boolean;
  /** I jediný kus ve směru jde na osu plochy (Vyplnit desku). */
  readonly fill?: boolean;
  /** Kusy vpravo od osy řady zrcadlově. */
  readonly mirror?: boolean;
}

/** Kus řady: uložení a zrcadlení. */
export interface ArraySpot {
  readonly mount: FaceMount;
  readonly mirrored: boolean;
}

interface Axis {
  readonly n: number;
  readonly from: number;
  readonly to: number;
  readonly size: number;
  readonly own: number;
  readonly pitch: number | undefined;
  readonly gap: number | undefined;
}

/** Středy kusů v jednom směru; text = proč se nevejdou. */
function along(a: Axis, centred: boolean, fill: boolean): number[] | string {
  if (a.n === 1) return [fill ? (a.from + a.to) / 2 : a.own];
  const even = (a.to - a.from - a.n * a.size) / (a.n + 1);
  if (a.pitch === undefined && a.gap === undefined && even < 0)
    return `${a.n} kusů po ${Math.round(a.size)} mm se na ${Math.round(a.to - a.from)} mm nevejde – zadej menší počet, rozměr nebo pitch`;
  const step = a.pitch ?? a.size + (a.gap ?? even);
  const start = centred ? (a.from + a.to - (a.n - 1) * step) / 2 : a.own;
  return Array.from({ length: a.n }, (_, i) => start + i * step);
}

/** Místa všech kusů řady (první = původní kus); text = proč řada nejde. */
export function arraySpots(m: Model, it: Item, mount: FaceMount, s: ArraySpec): ArraySpot[] | string {
  const x = faceExtent(m, it, mount);
  if (!x) return 'plocha neexistuje';
  const [cols, rows, centred] = [s.cols ?? 1, s.rows ?? 1, s.centred ?? true];
  // Vodorovně zleva doprava při pohledu na plochu – u některých stran jde osa u obráceně.
  const view = (u: number) => (x.flip ? x.u0 + x.u1 - u : u);
  const us = along(
    { n: cols, from: x.u0, to: x.u1, size: x.w, own: view(mount.u), pitch: s.pitch?.[0], gap: s.gap?.[0] },
    centred,
    !!s.fill,
  );
  const vs = along(
    { n: rows, from: x.v0, to: x.v1, size: x.h, own: mount.v, pitch: s.pitch?.[1], gap: s.gap?.[1] },
    centred,
    !!s.fill,
  );
  if (typeof us === 'string') return us;
  if (typeof vs === 'string') return vs;
  return vs.flatMap((v) =>
    us.map((u, i): ArraySpot => {
      const flip = !!s.mirror && i >= cols / 2;
      const angle = flip && mount.angle ? 360 - mount.angle : mount.angle;
      return { mount: { ...mount, u: view(u), v, angle }, mirrored: flip ? !it.mirrored : it.mirrored };
    }),
  );
}
