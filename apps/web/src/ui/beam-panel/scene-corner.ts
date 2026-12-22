// Roh střechy pro obrázek nárožní a úžlabní krokve (maketa panelu trámů, část 2): v půdorysu 45°, sklon menší
// (tg β = tg α / √2), větší průřez; námětky u nároží od pozednice k nároží, u úžlabí od úžlabí k hřebeni.
import { box, extrude, type P2, type P3, type Solid, type Tone } from '../field-picture/solids.ts';
import {
  EAVE,
  geo,
  masonry,
  PLATE_AT,
  rafter,
  rafterSide,
  WALL,
  WALL_BOTTOM,
  type Geo,
  type GeoInput,
} from './roof-geo.ts';

const SIZE = 2500;
const R2 = Math.SQRT2;

/** Krokev po úhlopříčce rohu od okapu k hřebeni. */
function diagonal(g: Geo, [w, h]: P2, top: number, drop: number, tone: Tone): Solid {
  const v = h / Math.cos(Math.atan(g.tan / R2));
  const low = (s: number) => g.top(s / R2) - drop - v;
  const [s0, s1] = [EAVE * R2, top * R2];
  const pts: P2[] = [
    [s0, low(s0)],
    [s1, low(s1)],
    [s1, low(s1) + v],
    [s0, low(s0) + v],
  ];
  return extrude({ o: [0, 0, 0], u: [1 / R2, 1 / R2, 0], v: [0, 0, 1] }, pts, [-w / 2, w / 2], tone);
}

/** Průsvitné roviny střechy nad krokvemi (obě strany rohu). */
function skins(g: Geo, region: readonly P2[]): Solid[] {
  const o: P3 = [0, 0, g.top(0) + 14];
  const behind = { bias: -260 };
  return [
    extrude(
      { o, u: [1, 0, 0], v: [0, g.cos, g.sin] },
      region.map(([x, y]): P2 => [x, y / g.cos]),
      [0, 6],
      'r',
      behind,
    ),
    extrude(
      { o, u: [0, -1, 0], v: [g.cos, 0, g.sin] },
      region.map(([x, y]): P2 => [-x, y / g.cos]),
      [0, 6],
      'r',
      behind,
    ),
  ];
}

function hipScene(g: Geo, sec: P2, tone: Tone): Solid[] {
  const top = 2350;
  const at = [700, 1400, 2100];
  const jack = { noPurlin: true };
  const edge = PLATE_AT + g.plate[0];
  const region: P2[] = [
    [EAVE, EAVE],
    [SIZE, EAVE],
    [SIZE, top],
    [top, top],
  ];
  return [
    masonry([0, SIZE], [0, WALL], [WALL_BOTTOM, 0]),
    masonry([0, WALL], [WALL, SIZE], [WALL_BOTTOM, 0]),
    box([PLATE_AT, SIZE], [PLATE_AT, edge], [0, g.plate[1]]),
    box([PLATE_AT, edge], [edge, SIZE], [0, g.plate[1]]),
    diagonal(g, sec, top, 0, tone),
    ...at.map((x) => rafter(g, x, [EAVE, x - 75], 'c', jack)),
    ...at.map((y) => rafterSide(g, y, [EAVE, y - 75], jack)),
    ...skins(g, region),
  ];
}

function valleyScene(g: Geo, sec: P2, tone: Tone): Solid[] {
  const top = 2250;
  const full = { noPurlin: true, squareTop: true };
  const jack = { ...full, noPlate: true };
  const edge = PLATE_AT + g.plate[0];
  const region: P2[] = [
    [-SIZE, EAVE],
    [EAVE, EAVE],
    [top, top],
    [-SIZE, top],
  ];
  return [
    masonry([-SIZE, WALL], [0, WALL], [WALL_BOTTOM, 0]),
    masonry([0, WALL], [-SIZE, 0], [WALL_BOTTOM, 0]),
    box([-SIZE, edge], [PLATE_AT, edge], [0, g.plate[1]]),
    box([PLATE_AT, edge], [-SIZE, PLATE_AT], [0, g.plate[1]]),
    diagonal(g, sec, top, 25, tone),
    ...[-2100, -1400, -700].flatMap((q) => [
      rafter(g, q, [EAVE, top], 'c', full),
      rafterSide(g, q, [EAVE, top], full),
    ]),
    ...[700, 1400].flatMap((q) => [
      rafter(g, q, [q + 75, top], 'c', jack),
      rafterSide(g, q, [q + 75, top], jack),
    ]),
    ...skins(g, region),
  ];
}

export function cornerScene(o: GeoInput, tone: Tone, kind: 'hip' | 'valley'): Solid[] {
  const g = geo({ slope: o.slope ?? 40 });
  return (kind === 'hip' ? hipScene : valleyScene)(g, o.sec ?? [100, 200], tone);
}
