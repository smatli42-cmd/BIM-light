// Povrch ve 3D (maketa povrch.mjs, axo): úprava v koutě místnosti, povrch na kvádru. Okolí kreslí společné
// vykreslení těles, plochy s povrchem jdou navrch ve skutečných barvách a spárách z jádra.
import type { TileAlign } from '@bim-light/core';
import { renderSolids, toward } from '../field-picture/render-solids.ts';
import { box, dot, type P2, type P3, type Solid } from '../field-picture/solids.ts';
import { path } from '../field-picture/drawing.ts';
import type { StageSize, Turn } from '../type-editor/shell/types.ts';
import { patch, skin, type SurfaceLook } from './look.ts';
import { heightOn, type Place } from './place.ts';

/** Plocha s povrchem: roh, směry u a v, velikost, normála a světlo. */
interface Face {
  readonly o: P3;
  readonly u: P3;
  readonly v: P3;
  readonly w: number;
  readonly h: number;
  readonly n: P3;
  readonly light: number;
}

const X: P3 = [1, 0, 0];
const Y: P3 = [0, 1, 0];
const Z: P3 = [0, 0, 1];
const back = (a: P3): P3 => [-a[0], -a[1], -a[2]];

function cube(): { scene: Solid[]; faces: Face[] } {
  const [a, b, c] = [1500, 1200, 1500];
  const side = { v: Z, h: c };
  return {
    scene: [box([0, a], [0, b], [0, c], 'c')],
    faces: [
      { ...side, o: [a, 0, 0], u: Y, w: b, n: X, light: 1 },
      { ...side, o: [0, 0, 0], u: X, w: a, n: back(Y), light: 0.88 },
      { ...side, o: [0, b, 0], u: back(Y), w: b, n: back(X), light: 0.92 },
      { ...side, o: [a, b, 0], u: back(X), w: a, n: Y, light: 0.96 },
    ],
  };
}

function corner(l: SurfaceLook, place: Place): { scene: Solid[]; faces: Face[] } {
  const [a, b, c] = [2400, 1800, 1800];
  const above = place === 'ceiling';
  const far = { bias: -3000 };
  const walls = above
    ? [
        box([-150, a], [-150, 0], [-500, c + 100], 'c', far),
        box([-150, 0], [0, b], [-500, c + 100], 'c', far),
      ]
    : [
        box([-150, a], [-150, 0], [-100, c + 500], 'c', far),
        box([-150, 0], [0, b], [-100, c + 500], 'c', far),
      ];
  const flat = above
    ? box([0, a], [0, b], [c, c + 100], 'c', { bias: -9000 })
    : box([0, a], [0, b], [-100, 0], 'c', { bias: -9000 });
  const scene = [...walls, flat];
  if (place === 'floor') return { scene, faces: [{ o: [0, 0, 0], u: X, v: Y, w: a, h: b, n: Z, light: 1 }] };
  if (above) return { scene, faces: [{ o: [0, 0, c], u: X, v: Y, w: a, h: b, n: back(Z), light: 1 }] };
  const h = place === 'wall' ? c + 500 : Math.min(c, heightOn(place, l, c));
  return {
    scene,
    faces: [
      { o: [0, 0, 0], u: Y, v: Z, w: b, h, n: X, light: 1 },
      { o: [0, 0, 0], u: X, v: Z, w: a, h, n: Y, light: 0.93 },
    ],
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function axoPicture(l: SurfaceLook, place: Place, { w, h }: StageSize, turn?: Turn): string {
  const block = place === 'facade';
  const { scene, faces } = block ? cube() : corner(l, place);
  const [az0, el0] = block ? [-38, 22] : [52, place === 'ceiling' ? -22 : 22];
  const [az, el] = [az0 + (turn?.az ?? 0), el0 + (turn?.el ?? 0)];
  // Do kouta místnosti se kouká jen zevnitř, kvádr se otáčí dokola.
  const view = block
    ? { az, el: clamp(el, -10, 85) }
    : { az: clamp(az, 8, 82), el: place === 'ceiling' ? clamp(el, -70, -6) : clamp(el, 6, 80) };
  const eye = toward(view);
  const over = (P: (q: P3) => P2): string =>
    faces
      .filter((f) => dot(f.n, eye) > 0.01)
      .map((f) => {
        const at = (x: number, y: number): P2 =>
          P([
            f.o[0] + f.u[0] * x + f.v[0] * y,
            f.o[1] + f.u[1] * x + f.v[1] * y,
            f.o[2] + f.u[2] * x + f.v[2] * y,
          ]);
        const edge = `${path([at(0, 0), at(f.w, 0), at(f.w, f.h), at(0, f.h)])}Z`;
        return (
          `<g data-d="col face">${skin(l, patch(f.w, f.h), at, f.light)}` +
          `<path style="fill:none;stroke:var(--dc, var(--pic-line));stroke-width:var(--dw, 1)" d="${edge}"/></g>`
        );
      })
      .join('');
  return renderSolids(scene, {
    ...view,
    w,
    h,
    pad: [54, 60, 40, 60],
    step: 400,
    over,
    label: 'Povrch ve 3D',
    cls: 'wp lp sf',
  });
}

/** Zarovnání v pohledu: bez spárořezu vždy od rohu. */
export const alignOf = (l: SurfaceLook): TileAlign => l.tile?.align ?? 'corner';
