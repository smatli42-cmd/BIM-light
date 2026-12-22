// Scény obrázků dvanácti prvků krovu (maketa panelu trámů, část 2: tesařská praxe). Zobrazený prvek má tón
// „a“, okolí „c“, zdivo „w“, rovina střechy „r“ (průsvitná). Vzpěra a hambalek jsou podle učebnic.
import type { BeamRole } from '@bim-light/core';
import { alongX, box, type P2, type Solid, type Tone } from '../field-picture/solids.ts';
import { cornerScene } from './scene-corner.ts';
import {
  brace,
  EAVE,
  FLOOR,
  geo,
  masonry,
  mirror,
  plate,
  PLATE_AT,
  post,
  purlin,
  rafter,
  rafterBack,
  WALL,
  wall,
  WALL_BOTTOM,
  type Geo,
  type GeoInput,
} from './roof-geo.ts';

type Scene = (o: GeoInput, tone: Tone) => Solid[];

function rafterScene(o: GeoInput, tone: Tone): Solid[] {
  const g = geo(o.sec ? { ...o, rafter: o.sec } : o);
  const [span, xs] = [[EAVE, g.ridge] as P2, [-1600, -800, 800, 1600]];
  const back = { noPlate: true, noPurlin: true, squareBottom: true };
  return [
    wall(-1900, 1900),
    plate(g, -1900, 1900),
    purlin(g, -1900, 1900),
    ...xs.map((x) => rafter(g, x, span)),
    rafter(g, 0, span, tone),
    ...[...xs, 0].map((x) => rafterBack(g, x, [g.ridge - 620, g.ridge], back)),
  ];
}

function plateScene(o: GeoInput, tone: Tone): Solid[] {
  const g = geo(o.sec ? { ...o, plate: o.sec } : o);
  return [
    wall(-1250, 1250),
    plate(g, -1250, 1250, tone),
    ...[-800, 0, 800].map((x) => rafter(g, x, [EAVE, 1050], 'c', { squareTop: true })),
  ];
}

/** Podélný výsek: vaznice na sloupcích s pásky, krokve přes ni. */
function lengthwise(
  g: Geo,
  half: number,
  xs: readonly number[],
  t: Partial<Record<'purlin' | 'post' | 'brace', Tone>>,
) {
  const first = -Math.floor((half - 150) / 800) * 800;
  const count = Math.floor((2 * half - 300) / 800) + 1;
  const ends = { squareTop: true, squareBottom: true };
  return [
    masonry([-half, half], [g.axisY - 380, g.axisY + 380], [FLOOR - 140, FLOOR]),
    purlin(g, -half, half, t.purlin),
    ...xs.flatMap((x) => [post(g, x, t.post), brace(g, x, 1, t.brace), brace(g, x, -1, t.brace)]),
    ...Array.from({ length: count }, (_, i) =>
      rafter(g, first + i * 800, [g.purlinAt - 600, g.purlinAt + 760], 'c', ends),
    ),
  ];
}
const purlinScene: Scene = (o, a) =>
  lengthwise(geo(o.sec ? { ...o, purlin: o.sec } : o), 1750, [-1000, 1000], { purlin: a });
const postScene: Scene = (o, a) =>
  lengthwise(geo(o.sec ? { ...o, post: o.sec[0] } : o), 1150, [0], { post: a });
const braceScene: Scene = (o, a) =>
  lengthwise(geo(o.sec ? { ...o, brace: o.sec[1] } : o), 1150, [0], { brace: a });

/** Dvojice kleštin těsně pod vaznicemi, od krokve ke krokvi. */
function collars(g: Geo, [w, h]: P2, tone: Tone): Solid[] {
  const z0 = g.purlinBottom - h;
  const outer = (z: number) => PLATE_AT + (z - (g.plate[1] - g.seat) - g.rafter[1] / g.cos) / g.tan;
  const far = (z: number) => 2 * g.ridge - outer(z);
  const pts: P2[] = [
    [outer(z0), z0],
    [far(z0), z0],
    [far(z0 + h), z0 + h],
    [outer(z0 + h), z0 + h],
  ];
  return [alongX(pts, -50 - w, -50, tone), alongX(pts, 50, 50 + w, tone)];
}

/** Dvojice vzpěr z vazného trámu do sloupku pod 55°. */
function struts(g: Geo, [w, h]: P2, tie: number, tone: Tone): Solid[] {
  const ang = (55 * Math.PI) / 180;
  const y1 = g.axisY - g.post / 2;
  const [zt, zf] = [g.purlinBottom - 220, FLOOR + tie];
  const low = zt - h / Math.cos(ang);
  const foot = (z: number) => y1 - (z - zf) / Math.tan(ang);
  const pts: P2[] = [
    [foot(low), zf],
    [y1, low],
    [y1, zt],
    [foot(zt), zf],
  ];
  return [alongX(pts, -w / 2, w / 2, tone), alongX(mirror(g, pts), -w / 2, w / 2, tone)];
}

/** Plná vazba stojaté stolice příčně: zdi, strop, pozednice, vaznice na sloupcích, krokve a kleštiny. */
function trussScene(o: GeoInput, t: { collar?: Tone; strut?: Tone }): Solid[] {
  const g = geo({ slope: o.slope ?? 40, ridge: 2300, purlinAt: 1250, rafter: [100, 160] });
  const xs: P2 = [-1000, 300];
  const tie = t.strut ? 180 : 0;
  const far = ([a, b]: P2): P2 => [2 * g.ridge - b, 2 * g.ridge - a];
  const side = (at: (y: P2) => P2) => [
    masonry(xs, at([0, WALL]), [FLOOR, 0]),
    box(xs, at([PLATE_AT, PLATE_AT + g.plate[0]]), [0, g.plate[1]]),
    box([-900, 300], at([g.purlinAt, g.purlinAt + g.purlin[0]]), [g.purlinBottom, g.purlinTop]),
    box([-70, 70], at([g.axisY - 70, g.axisY + 70]), [FLOOR + tie, g.purlinBottom]),
  ];
  const pair = (x: number, w: number) => [
    rafter(g, x, [EAVE, g.ridge], 'c', { w }),
    rafterBack(g, x, [EAVE, g.ridge], { w }),
  ];
  return [
    masonry(xs, [0, 2 * g.ridge], [FLOOR - 140, FLOOR]),
    ...side((y) => y),
    ...side(far),
    ...(tie ? [box([-80, 80], [WALL, 2 * g.ridge - WALL], [FLOOR, FLOOR + tie])] : []),
    ...pair(-800, 80),
    ...pair(0, 100),
    ...collars(g, (t.collar && o.sec) || [60, 160], t.collar ?? 'c'),
    ...(t.strut ? struts(g, o.sec ?? [140, 140], tie, t.strut) : []),
  ];
}

/** Hambalek: jeden trám mezi párem krokví v horní třetině výšky. */
function collarBeamScene(o: GeoInput, tone: Tone): Solid[] {
  const g = geo({ slope: o.slope ?? 40, ridge: 2300 });
  const [w, h] = o.sec ?? [80, 160];
  const peak = g.under(g.ridge);
  const z = peak - (peak - g.plate[1]) * 0.38;
  const y = (q: number) => PLATE_AT + (q - (g.plate[1] - g.seat)) / g.tan;
  const pts: P2[] = [
    [y(z), z],
    [2 * g.ridge - y(z), z],
    [2 * g.ridge - y(z + h), z + h],
    [y(z + h), z + h],
  ];
  const pair = (x: number, t: Tone, half: number) => [
    rafter(g, x, [EAVE, g.ridge], 'c', { noPurlin: true }),
    rafterBack(g, x, [EAVE, g.ridge], { noPurlin: true }),
    alongX(pts, x - half, x + half, t),
  ];
  const xs: P2 = [-1050, 250];
  const base = (at: (q: P2) => P2) => [
    masonry(xs, at([0, WALL]), [WALL_BOTTOM, 0]),
    box(xs, at([PLATE_AT, PLATE_AT + g.plate[0]]), [0, g.plate[1]]),
  ];
  return [
    ...base((q) => q),
    ...base(([a, b]) => [2 * g.ridge - b, 2 * g.ridge - a]),
    ...pair(-800, 'c', 40),
    ...pair(0, tone, w / 2),
  ];
}

/** Dvě výměny mezi krokvemi nad a pod komínem; nesou přerušenou krokev. */
function trimmerScene(o: GeoInput, tone: Tone): Solid[] {
  const g = geo({ slope: o.slope ?? 40 });
  const [w, h] = o.sec ?? [80, 160];
  const trimmer = (y: number) => {
    const p = (u: number, v: number): P2 => [y + g.cos * u - g.sin * v, g.under(y) + g.sin * u + g.cos * v];
    return alongX([p(-w / 2, 0), p(w / 2, 0), p(w / 2, h), p(-w / 2, h)], 840, 2360, tone);
  };
  const cut = { noPurlin: true, squareTop: true };
  return [
    wall(-250, 3450),
    plate(g, -250, 3450),
    ...[0, 800, 2400, 3200].map((x) => rafter(g, x, [EAVE, 2700], 'c', cut)),
    rafter(g, 1600, [EAVE, 1000 - w / 2], 'c', cut),
    rafter(g, 1600, [1900 + w / 2, 2700], 'c', { ...cut, noPlate: true, squareBottom: true }),
    trimmer(1000),
    trimmer(1900),
    box([1400, 1800], [1250, 1650], [g.under(1250) - 250, g.under(1650) + 720], 'w'),
  ];
}

/** Obecný trám na dvou zdech. */
function beamScene(o: GeoInput, tone: Tone): Solid[] {
  const [w, h] = o.sec ?? [160, 220];
  return [
    masonry([-700, 700], [0, 300], [-700, 0]),
    masonry([-700, 700], [2500, 2800], [-700, 0]),
    box([-w / 2, w / 2], [40, 2760], [0, h], tone),
  ];
}

export const SCENES: Readonly<Record<BeamRole, Scene>> = {
  rafter: rafterScene,
  wallplate: plateScene,
  purlin: purlinScene,
  post: postScene,
  collar: (o, a) => trussScene(o, { collar: a }),
  brace: braceScene,
  hip: (o, a) => cornerScene(o, a, 'hip'),
  valley: (o, a) => cornerScene(o, a, 'valley'),
  trimmer: trimmerScene,
  collarBeam: collarBeamScene,
  strut: (o, a) => trussScene(o, { strut: a }),
  beam: beamScene,
};
