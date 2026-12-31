// Díly žaluzie v kastlíku a pod ním (návrh venkovních žaluzií, Kresba a příklad 7): nosič, lamely, složený svazek,
// spodní lišta a vodicí lišty. Jedny míry pro řez, pohled i 3D. Hloubka v od vnějšího líce, výška z nad spodkem otvoru.
import type { ShadingBox } from './box.ts';
import { BLINDS, BOTTOM_BAR, HEAD_RAIL, isBlind, RAIL, ROLL_BAR, ROLLER_SLAT, SHAFT } from './library.ts';

/** Obdélník průřezu: hloubky v0 < v1, výšky z0 < z1. */
export interface PartRect {
  readonly v0: number;
  readonly v1: number;
  readonly z0: number;
  readonly z1: number;
}

export interface BlindParts {
  readonly head: PartRect;
  /** Složené lamely nad spodní lištou; výška 0 u celé stažené žaluzie. */
  readonly bundle: PartRect;
  readonly bar: PartRect;
  /** Výšky os rozevřených lamel shora dolů; roleta a látka je nemají. */
  readonly slats: readonly number[];
  /** Spuštěná roleta nebo látka (svislá plocha) a návin v průřezu; žaluzie je nemá. */
  readonly curtain: PartRect | null;
  readonly roll: { readonly v: number; readonly z: number; readonly r: number } | null;
  /** Výšky vodorovných čar, které jsou vidět na pohledu. */
  readonly seams: readonly number[];
  /** Hloubka lamely a její naklopení (rad). */
  readonly slat: number;
  readonly tilt: number;
  /** Spodní hrana žaluzie. */
  readonly bottom: number;
}

const around = (axis: number, width: number, z0: number, z1: number): PartRect => ({
  v0: axis - width / 2,
  v1: axis + width / 2,
  z0,
  z1,
});

/** Desky kastlíku (horní, čelní); přiznaný kastlík má místo nich krycí plech, tedy obrys celého kastlíku. */
export function boxBoards(b: ShadingBox): PartRect[] {
  const [v0, v1] = b.depth;
  if (b.mount === 'exposed') return [{ v0, v1, z0: b.bottom, z1: b.top }];
  const under = b.top - b.board;
  return [
    ...(b.board > 0 ? [{ v0, v1, z0: under, z1: b.top }] : []),
    ...(b.front > 0 ? [{ v0, v1: v0 + b.front, z0: b.bottom, z1: under }] : []),
  ];
}

/** Roleta a látka: schránka stojí na spodní hraně kastlíku, návin se stahováním zmenšuje. */
function rollParts(b: ShadingBox): BlindParts {
  const { kind, drawn } = b.values;
  const share = Math.min(1, Math.max(0, drawn / 100));
  const bottom = b.bottom - b.clear * share;
  const thick = kind === 'roller' ? ROLLER_SLAT.thickness : 1;
  const top = b.bottom + b.stack;
  const barTop = Math.min(b.bottom, bottom + ROLL_BAR[1]);
  const pitch = kind === 'roller' ? ROLLER_SLAT.pitch : 0;
  const count = pitch ? Math.max(0, Math.ceil((b.bottom - barTop) / pitch) - 1) : 0;
  const full = b.stack / 2 - 8;
  // Přiznaný kastlík je sám schránkou.
  const housing = b.mount === 'exposed' ? 0 : b.stack;
  return {
    head: around(b.axis, b.stack, top - housing, top),
    bundle: around(b.axis, 0, b.bottom, b.bottom),
    bar: around(b.axis, ROLL_BAR[0], bottom, barTop),
    slats: [],
    curtain: share > 0 ? around(b.axis, thick, barTop, b.bottom) : null,
    roll: { v: b.axis, z: b.bottom + b.stack / 2, r: SHAFT / 2 + (full - SHAFT / 2) * (1 - share * 0.7) },
    seams: [...Array.from({ length: count }, (_, i) => b.bottom - (i + 1) * pitch), barTop],
    slat: 0,
    tilt: 0,
    bottom,
  };
}

/** Žaluzie, roleta nebo látka podle stažení. */
export function blindParts(b: ShadingBox): BlindParts {
  const { kind, drawn, tilt } = b.values;
  if (!isBlind(kind)) return rollParts(b);
  const { slat, pitch } = BLINDS[kind];
  // Svazek dosedá na spodní hranu kastlíku; v nízkém (ručně zadaném) kastlíku vyčnívá dolů.
  const top = Math.min(b.bottom + b.stack, b.top - b.board);
  const under = top - HEAD_RAIL[1];
  const folded = b.stack - HEAD_RAIL[1] - BOTTOM_BAR;
  const share = Math.min(1, Math.max(0, drawn / 100));
  const bottom = share > 0 ? b.clear * (1 - share) : top - b.stack;
  const rest = folded * (1 - share);
  const barTop = bottom + BOTTOM_BAR;
  const free = under - barTop - rest;
  const count = share > 0 ? Math.max(0, Math.floor((free - pitch / 2) / pitch) + 1) : 0;
  const slats = Array.from({ length: count }, (_, i) => under - pitch / 2 - i * pitch);
  return {
    head: around(b.axis, HEAD_RAIL[0], under, top),
    bundle: around(b.axis, slat, barTop, barTop + rest),
    bar: around(b.axis, slat, bottom, barTop),
    ...{ slats, curtain: null, roll: null, seams: [...slats, barTop] },
    slat,
    tilt: (tilt * Math.PI) / 180,
    bottom,
  };
}

/** Vodicí lišta (průřez v hloubce) od spodku otvoru ke kastlíku. */
export const railDepth = (b: ShadingBox): readonly [number, number] => {
  const half = b.values.rails === 'cable' ? 1.5 : RAIL[1] / 2;
  return [b.axis - half, b.axis + half];
};
