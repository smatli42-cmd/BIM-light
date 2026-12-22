// Geometrie výseku krovu pro obrázky prvků (maketa panelu trámů, část 2 a 3): sklon a průřezy jsou skutečné,
// délky zkrácené, ostatní míry běžné stojaté stolice. Z ní se skládají scény dvanácti prvků (scenes.ts).
// Souřadnice obrázku v mm: x po hřebeni, y od okapu k hřebeni, z od koruny zdi.
import { alongX, alongY, box, type P2, type Solid, type Tone } from '../field-picture/solids.ts';

/** Zadání výseku; `sec` = průřez [šířka, výška] zobrazeného prvku. */
export interface GeoInput {
  readonly slope?: number;
  readonly sec?: P2;
  readonly rafter?: P2;
  readonly plate?: P2;
  readonly purlin?: P2;
  readonly post?: number;
  readonly brace?: number;
  /** Vzdálenost hřebene a vaznice od líce zdi. */
  readonly ridge?: number;
  readonly purlinAt?: number;
}

export const WALL = 440;
/** Vnější líc pozednice od vnějšího líce zdi. */
export const PLATE_AT = 240;
export const EAVE = -420;
export const FLOOR = -560;
export const WALL_BOTTOM = -380;

export interface Geo {
  readonly sec: P2 | undefined;
  readonly tan: number;
  readonly cos: number;
  readonly sin: number;
  readonly rafter: P2;
  readonly plate: P2;
  readonly purlin: P2;
  readonly post: number;
  readonly brace: number;
  readonly ridge: number;
  readonly purlinAt: number;
  /** Svislá hloubka osedlání (nejvýš třetina výšky krokve). */
  readonly seat: number;
  /** Spodní a horní líc krokve v místě y. */
  readonly under: (y: number) => number;
  readonly top: (y: number) => number;
  /** Horní a spodní líc vaznice, její osa. */
  readonly purlinTop: number;
  readonly purlinBottom: number;
  readonly axisY: number;
}

export function geo(o: GeoInput = {}): Geo {
  const a = ((o.slope ?? 40) * Math.PI) / 180;
  const [tan, cos, sin] = [Math.tan(a), Math.cos(a), Math.sin(a)];
  const rafter = o.rafter ?? [80, 160];
  const plate = o.plate ?? [140, 140];
  const purlin = o.purlin ?? [160, 200];
  const purlinAt = o.purlinAt ?? 1500;
  const seat = Math.min(rafter[1] / 3, 50) / cos;
  const under = (y: number) => plate[1] - seat + tan * (y - PLATE_AT);
  const purlinTop = under(purlinAt) + seat;
  return {
    sec: o.sec,
    tan,
    cos,
    sin,
    rafter,
    plate,
    purlin,
    post: o.post ?? 140,
    brace: o.brace ?? 120,
    ridge: o.ridge ?? 2750,
    purlinAt,
    seat,
    under,
    top: (y) => under(y) + rafter[1] / cos,
    purlinTop,
    purlinBottom: purlinTop - purlin[1],
    axisY: purlinAt + purlin[0] / 2,
  };
}

export interface RafterOptions {
  readonly w?: number;
  /** Bez osedlání na pozednici / vaznici. */
  readonly noPlate?: boolean;
  readonly noPurlin?: boolean;
  /** Kolmý řez horního / dolního konce (jinak svislý). */
  readonly squareTop?: boolean;
  readonly squareBottom?: boolean;
}

/** Profil krokve v (y, z) s osedláním na pozednici a vaznici. */
function rafterProfile(g: Geo, y0: number, y1: number, o: RafterOptions): P2[] {
  const h = g.rafter[1];
  const seat = (y: number, top: number): P2[] => [
    [y, g.under(y)],
    [y, top],
    [y + g.seat / g.tan, top],
  ];
  const end = (y: number, square?: boolean): P2 =>
    square ? [y - h * g.sin, g.under(y) + h * g.cos] : [y, g.under(y) + h / g.cos];
  const sits = (y: number) => y0 < y - 50 && y1 > y + 250;
  return [
    [y0, g.under(y0)],
    ...(!o.noPlate && sits(PLATE_AT) ? seat(PLATE_AT, g.plate[1]) : []),
    ...(!o.noPurlin && sits(g.purlinAt) ? seat(g.purlinAt, g.purlinTop) : []),
    [y1, g.under(y1)],
    end(y1, o.squareTop),
    end(y0, o.squareBottom),
  ];
}

/** Zrcadlo profilu přes hřeben (protější strana střechy). */
export const mirror = (g: Geo, pts: readonly P2[]): P2[] => pts.map(([y, z]) => [2 * g.ridge - y, z]);

export function rafter(g: Geo, x: number, [y0, y1]: P2, tone: Tone = 'c', o: RafterOptions = {}): Solid {
  const w = (o.w ?? g.rafter[0]) / 2;
  return alongX(rafterProfile(g, y0, y1, o), x - w, x + w, tone);
}
/** Protější krokev (zrcadlo přes hřeben). */
export function rafterBack(g: Geo, x: number, [y0, y1]: P2, o: RafterOptions = {}): Solid {
  const w = (o.w ?? g.rafter[0]) / 2;
  return alongX(mirror(g, rafterProfile(g, y0, y1, o)), x - w, x + w, 'c');
}
/** Krokev druhé roviny rohu (okap podél y, stoupá s x). */
export function rafterSide(g: Geo, y: number, [x0, x1]: P2, o: RafterOptions = {}): Solid {
  return alongY(rafterProfile(g, x0, x1, o), y - g.rafter[0] / 2, y + g.rafter[0] / 2, 'c');
}

const HATCH = { hatch: true } as const;
export const masonry = (x: P2, y: P2, z: P2): Solid => box(x, y, z, 'w', HATCH);
export const wall = (x0: number, x1: number): Solid => masonry([x0, x1], [0, WALL], [WALL_BOTTOM, 0]);
export const plate = (g: Geo, x0: number, x1: number, tone: Tone = 'c'): Solid =>
  box([x0, x1], [PLATE_AT, PLATE_AT + g.plate[0]], [0, g.plate[1]], tone);
export const purlin = (g: Geo, x0: number, x1: number, tone: Tone = 'c'): Solid =>
  box([x0, x1], [g.purlinAt, g.purlinAt + g.purlin[0]], [g.purlinBottom, g.purlinTop], tone);
export const post = (g: Geo, x: number, tone: Tone = 'c'): Solid => {
  const h = g.post / 2;
  return box([x - h, x + h], [g.axisY - h, g.axisY + h], [FLOOR, g.purlinBottom], tone);
};

/** Pásek v rovině vaznice pod 45° (strana +1 / −1 po vaznici). */
export function brace(g: Geo, x: number, side: 1 | -1, tone: Tone = 'c'): Solid {
  const t = g.brace;
  const z0 = g.purlinBottom - 720;
  const dz = t * Math.SQRT2;
  const x0 = x + (side * g.post) / 2;
  const at = (z: number): P2 => [x0 + side * (g.purlinBottom - z), g.purlinBottom];
  return alongY([[x0, z0], at(z0), at(z0 + dz), [x0, z0 + dz]], g.axisY - t / 2, g.axisY + t / 2, tone);
}
