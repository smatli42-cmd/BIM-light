// Zlom povrchu kolem hrany (STAV-tvary-3d H): v rovině kolmé na hranu se obejde malý kruh a změří se, kolik z něj
// zabírá hmota všech dílů celku. Rovný nebo plynulý povrch má půlku (180°), vypuklá hrana méně, vydutý kout více.
// Malý kruh pozná ostrou hranu a spáru, větší hranu se zaoblením.
import type { Vec3 } from '../covering/frame.ts';
import type { InsideTest } from './inside.ts';
import { at } from './types.ts';

/** Kruh na ostrou hranu, na malé zaoblení a na zaoblený okraj (mm). */
const SMALL = 1.5;
const MIDDLE = 4;
const WIDE = [14, 8] as const;
/** Odchylka hmoty od půlkruhu (rad), od které je hrana vidět – stejná mez jako hladké stínování. */
const SHARP = (25 * Math.PI) / 180;
/** Náznak vypuklosti na středním kruhu (zaoblení R 15 tu má asi 7°). */
const HINT = (4 * Math.PI) / 180;
/**
 * Tenký okraj zaoblený z obou stran (do 1 cm): kruh kolem něj je skoro prázdný. Vnitřní a vnější hrana by ve 3D splynuly
 * v dvojitou čáru, okraj proto kreslí jen silueta.
 */
const THIN = (105 * Math.PI) / 180;
/** Vzorků na kruhu a půlení při hledání přesné hranice hmoty. */
const AROUND = 16;
const HALVINGS = 4;

/** Nejvzdálenější bod, na který se zlom ptá (mm). */
export const REACH = WIDE[0] * 1.2;

export type Axes = readonly [Vec3, Vec3];

/** Dva jednotkové směry kolmé na úsečku a → b. */
export function crossAxes(a: Vec3, b: Vec3): Axes {
  const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const d = { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l };
  const s = Math.abs(d.z) < 0.7 ? { x: -d.y, y: d.x, z: 0 } : { x: 0, y: -d.z, z: d.y };
  const k = Math.hypot(s.x, s.y, s.z);
  const u = { x: s.x / k, y: s.y / k, z: s.z / k };
  return [u, { x: d.y * u.z - d.z * u.y, y: d.z * u.x - d.x * u.z, z: d.x * u.y - d.y * u.x }];
}

/** Hmota na kruhu: oblouk [od, do] (proti směru hodin), `full` = samá hmota, `none` = nic, null = víc oblouků. */
type Arc = readonly [number, number] | 'full' | 'none' | null;

function solidArc(p: Vec3, [u, v]: Axes, r: number, inside: InsideTest): Arc {
  const on = (t: number) => {
    const [c, s] = [Math.cos(t) * r, Math.sin(t) * r];
    return inside(p.x + u.x * c + v.x * s, p.y + u.y * c + v.y * s, p.z + u.z * c + v.z * s);
  };
  const step = (2 * Math.PI) / AROUND;
  // Pootočení: vzorek přesně v rovině spáry by nepatřil ani jednomu dílu.
  const angle = (i: number) => (i + 0.37) * step;
  const hits = Array.from({ length: AROUND }, (_, i) => on(angle(i)));
  const changes = hits.flatMap((h, i) => (h === at(hits, (i + 1) % AROUND) ? [] : [i]));
  if (!changes.length) return hits[0] ? 'full' : 'none';
  if (changes.length > 2) return null;
  const border = (i: number) => {
    let [lo, hi] = [angle(i), angle(i + 1)];
    for (let k = 0; k < HALVINGS; k++) {
      const t = (lo + hi) / 2;
      if (on(t) === hits[i]) lo = t;
      else hi = t;
    }
    return (lo + hi) / 2;
  };
  const [a, b] = [border(at(changes, 0)), border(at(changes, 1))];
  return hits[(at(changes, 0) + 1) % AROUND] ? [a, b] : [b, a + 2 * Math.PI];
}

const isArc = (a: Arc): a is readonly [number, number] => Array.isArray(a);
/** Odchylka od rovného povrchu: záporná = vypuklá hrana, kladná = kout. */
const turnOf = ([a, b]: readonly [number, number]) => b - a - Math.PI;

/** Normály povrchu po obou stranách hrany v místě, kde ho protne kruh r. */
function sideNormals(p: Vec3, axes: Axes, r: number, arc: readonly [number, number], inside: InsideTest) {
  const next = solidArc(p, axes, r * 1.15, inside);
  const far = isArc(next) ? next : arc;
  const [u, v] = axes;
  return ([0, 1] as const).map((k): Vec3 => {
    const [t0, t1] = [arc[k], far[k]];
    const [x, y] = [Math.cos(t1) * r * 1.15 - Math.cos(t0) * r, Math.sin(t1) * r * 1.15 - Math.sin(t0) * r];
    // Hmota začíná v arc[0] a končí v arc[1]: ven je před začátkem a za koncem.
    const s = k ? 1 : -1;
    const [nx, ny] = [-y * s, x * s];
    const l = Math.hypot(nx, ny) || 1;
    return { x: (u.x * nx + v.x * ny) / l, y: (u.y * nx + v.y * ny) / l, z: (u.z * nx + v.z * ny) / l };
  }) as [Vec3, Vec3];
}

/**
 * Hrana v bodě: `sharp` = kreslí se vždy, dvojice normál = zaoblená vypuklá hrana (nekreslí se tam, kde její oblouk
 * tvoří obrys – byla by dvakrát), `smooth` = povrch jde plynule, `buried` = uvnitř hmoty.
 */
export type EdgeTurn = 'sharp' | 'smooth' | 'buried' | readonly [Vec3, Vec3];

export function edgeTurn(p: Vec3, axes: Axes, inside: InsideTest): EdgeTurn {
  const small = solidArc(p, axes, SMALL, inside);
  if (small === 'full') return 'buried';
  // Víc oblouků na nejmenším kruhu = skutečná spára nebo plech.
  if (!isArc(small) || Math.abs(turnOf(small)) > SHARP) return 'sharp';
  const middle = solidArc(p, axes, MIDDLE, inside);
  if (isArc(middle) && turnOf(middle) > SHARP) return 'sharp';
  // Nejdřív náznak zblízka: velký kruh kolem tenkého okraje by za vypuklou hranu vzal celý okraj.
  if (!isArc(middle) || turnOf(middle) > -HINT) return 'smooth';
  for (const r of WIDE) {
    const wide = solidArc(p, axes, r, inside);
    if (!isArc(wide)) continue;
    if (turnOf(wide) < -THIN) return 'smooth';
    if (turnOf(wide) < -SHARP) return sideNormals(p, axes, r, wide, inside);
    break;
  }
  return turnOf(middle) < -SHARP ? sideNormals(p, axes, MIDDLE, middle, inside) : 'smooth';
}
