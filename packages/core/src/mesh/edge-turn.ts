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
/** Do této odchylky (rad) je zlom slabý: podél hrany mívá místa nad mezí i pod ní, rozhodne se za celou hranu. */
const WEAK = (40 * Math.PI) / 180;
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
/** Normála se počítá z rozdílu dvou blízkých kruhů: hranice musí být přesnější. */
const FINE = 9;
const WIDER = 1.15;
/** Odchylka (sinus), do které povrch vychází z hrany rovně; zaoblení R 15 má na středním kruhu 0,13. */
const PLANE = 0.05;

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

function solidArc(p: Vec3, [u, v]: Axes, r: number, inside: InsideTest, halvings = HALVINGS): Arc {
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
    for (let k = 0; k < halvings; k++) {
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

/** Povrch na jedné straně hrany v kruhu r: normála v rovině os a jak moc povrch uhýbá z roviny, která jde hranou. */
function sideAt(own: Arc, next: Arc, r: number, k: 0 | 1) {
  if (!isArc(own) || !isArc(next)) return null;
  const [t0, t1] = [own[k], next[k]];
  const [x, y] = [Math.cos(t1) * r * WIDER - Math.cos(t0) * r, Math.sin(t1) * r * WIDER - Math.sin(t0) * r];
  // Hmota začíná v arc[0] a končí v arc[1]: ven je před začátkem a za koncem.
  const s = (k ? 1 : -1) / (Math.hypot(x, y) || 1);
  const [nx, ny] = [-y * s, x * s];
  return { nx, ny, off: Math.abs(Math.cos(t0) * nx + Math.sin(t0) * ny) };
}

/**
 * Normály povrchu po obou stranách hrany. Strana, kde rovina začíná přímo v hraně (plocha okraje), se měří zblízka –
 * velký kruh by úzký okraj přešel a změřil až jeho vnější stěnu. Zaoblená strana se měří za zaoblením.
 */
function sideNormals(p: Vec3, axes: Axes, r: number, inside: InsideTest): readonly [Vec3, Vec3] | null {
  const arcs = [MIDDLE, MIDDLE * WIDER, r, r * WIDER].map((k) => solidArc(p, axes, k, inside, FINE));
  const [a, b, c, d] = arcs as [Arc, Arc, Arc, Arc];
  const [u, v] = axes;
  const side = (k: 0 | 1): Vec3 | null => {
    const close = sideAt(a, b, MIDDLE, k);
    const n = close && close.off < PLANE ? close : (sideAt(c, d, r, k) ?? close);
    return n && { x: u.x * n.nx + v.x * n.ny, y: u.y * n.nx + v.y * n.ny, z: u.z * n.nx + v.z * n.ny };
  };
  const [n, m] = [side(0), side(1)];
  return n && m && [n, m];
}

/**
 * Hrana v bodě: `sharp` = kreslí se vždy, `weak` = zlom těsně nad mezí (rozhodne celá hrana), dvojice normál = zaoblená vypuklá hrana (nekreslí se tam, kde její oblouk
 * tvoří obrys – byla by dvakrát), `smooth` = povrch jde plynule, `buried` = uvnitř hmoty.
 */
export type EdgeTurn = 'sharp' | 'weak' | 'smooth' | 'buried' | readonly [Vec3, Vec3];

export function edgeTurn(p: Vec3, axes: Axes, inside: InsideTest): EdgeTurn {
  const small = solidArc(p, axes, SMALL, inside);
  if (small === 'full') return 'buried';
  // Víc oblouků na nejmenším kruhu = skutečná spára nebo plech.
  if (!isArc(small)) return 'sharp';
  if (Math.abs(turnOf(small)) > SHARP) return Math.abs(turnOf(small)) > WEAK ? 'sharp' : 'weak';
  const middle = solidArc(p, axes, MIDDLE, inside);
  if (isArc(middle) && turnOf(middle) > SHARP) return turnOf(middle) > WEAK ? 'sharp' : 'weak';
  // Nejdřív náznak zblízka: velký kruh kolem tenkého okraje by za vypuklou hranu vzal celý okraj.
  if (!isArc(middle) || turnOf(middle) > -HINT) return 'smooth';
  for (const r of WIDE) {
    const wide = solidArc(p, axes, r, inside);
    if (!isArc(wide)) continue;
    if (turnOf(wide) < -THIN) return 'smooth';
    if (turnOf(wide) < -SHARP) return sideNormals(p, axes, r, inside) ?? 'smooth';
    break;
  }
  return turnOf(middle) < -SHARP ? (sideNormals(p, axes, MIDDLE, inside) ?? 'smooth') : 'smooth';
}
