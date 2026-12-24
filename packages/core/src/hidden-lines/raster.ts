// Obraz „kdo je kde vidět“ pro barevné plochy: jemná mřížka bodů, v každém nejbližší povrch. Z ní regions.ts obtáhne
// plochy jedné barvy; přesný tvar jim dají čáry kresby.
import { ownerOf } from './owner.ts';
import type { Soup } from './soup.ts';
import type { LineScene, Rect2 } from './types.ts';

/** Velikost bodu (mm papíru) a nejvíc bodů na delší straně. */
const DOT = 0.1;
const MOST = 3000;

export interface RasterKey {
  readonly key: string;
  readonly body: number;
  readonly cut: boolean;
}

export interface Raster {
  readonly x0: number;
  readonly y0: number;
  readonly dot: number;
  readonly nx: number;
  readonly ny: number;
  /** Číslo barvy v každém bodě; 0 = nic. */
  readonly label: Int32Array;
  /** Barva, těleso a řezná / pohledová plocha ke každému číslu; různí vlastníci mají různá čísla. */
  readonly keys: readonly RasterKey[];
}

type Layout = Omit<Raster, 'label' | 'keys'>;

/** Nejbližší trojúhelník v každém bodě (−1 = nic) a jeho hloubka. */
interface Top {
  readonly depth: Float32Array;
  readonly tri: Int32Array;
}

/** Trojúhelník `t` zapíše do bodů, kde je nejblíž; `front` = posun hloubky v násobcích tolerance. */
function paint(s: Soup, r: Layout, t: number, front: number, slack: (d: number) => number, top: Top): void {
  const v = s.xy.subarray(6 * t, 6 * t + 6) as unknown as readonly [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const [ax, ay, bx, by, cx, cy] = v;
  const g0 = s.depth[3 * t] as number;
  const g1 = s.depth[3 * t + 1] as number;
  const g2 = s.depth[3 * t + 2] as number;
  const { depth, tri } = top;
  const row = (y: number) => (y - r.y0) / r.dot - 0.5;
  // Krajní řádek a sloupec zůstanou prázdné: plocha přes okraj obrazu má pak v obraze celý obrys.
  const y0 = Math.max(1, Math.ceil(row(Math.min(ay, by, cy))));
  const y1 = Math.min(r.ny - 2, Math.floor(row(Math.max(ay, by, cy))));
  for (let y = y0; y <= y1; y++) {
    const py = r.y0 + (y + 0.5) * r.dot;
    const p = ay > py === by > py ? NaN : ax + ((bx - ax) * (py - ay)) / (by - ay);
    const q = by > py === cy > py ? NaN : bx + ((cx - bx) * (py - by)) / (cy - by);
    const w = cy > py === ay > py ? NaN : cx + ((ax - cx) * (py - cy)) / (ay - cy);
    // Řádek protnou vždy právě dvě strany, nebo žádná.
    const [m, n] = Number.isNaN(p) ? [q, w] : [p, Number.isNaN(q) ? w : q];
    if (Number.isNaN(m) || Number.isNaN(n)) continue;
    const x0 = Math.max(1, Math.ceil((Math.min(m, n) - r.x0) / r.dot - 0.5));
    const x1 = Math.min(r.nx - 2, Math.ceil((Math.max(m, n) - r.x0) / r.dot - 0.5) - 1);
    const line = y * r.nx;
    for (let x = x0; x <= x1; x++) {
      const d = g0 + g1 * (r.x0 + (x + 0.5) * r.dot) + g2 * py;
      const old = depth[line + x] as number;
      if (front >= 0 && d >= old) continue;
      const z = front === 0 ? d : d + slack(d) * front;
      if (z >= old) continue;
      depth[line + x] = z;
      tri[line + x] = t;
    }
  }
}

/** Nejbližší povrchy: neprůhledné (povrch na líci má přednost před tím, na čem leží) a sklo před nimi. */
function nearest(s: Soup, r: Layout, slack: (d: number) => number, bodies: number) {
  const size = r.nx * r.ny;
  const solid: Top = { depth: new Float32Array(size).fill(Infinity), tri: new Int32Array(size).fill(-1) };
  // Posun hloubky podle tělesa: shodné plochy dvou těles vždy vyhraje totéž (jako u čar).
  for (let t = 0; t < s.count; t++) {
    if (s.kind[t] === 1) continue;
    const front = s.kind[t] === 2 ? -4 : (0.1 * (s.body[t] as number)) / bodies;
    paint(s, r, t, front, slack, solid);
  }
  const glass: Top = { depth: solid.depth.slice(), tri: new Int32Array(size).fill(-1) };
  for (let t = 0; t < s.count; t++) if (s.kind[t] === 1) paint(s, r, t, 0, slack, glass);
  return { solid: solid.tri, glass: glass.tri };
}

export function rasterize(s: Soup, scene: LineScene, box: Rect2): Raster {
  const dot = Math.max(DOT * scene.unit, Math.max(box.x1 - box.x0, box.y1 - box.y0) / MOST);
  // Okraj jednoho prázdného bodu dokola: obtažení nemusí hlídat kraje.
  const [x0, y0] = [box.x0 - dot, box.y0 - dot];
  const nx = Math.ceil((box.x1 - box.x0) / dot) + 2;
  const ny = Math.ceil((box.y1 - box.y0) / dot) + 2;
  const r = { x0, y0, dot, nx, ny };
  const { solid, glass } = nearest(s, r, (d) => scene.projector.slack(0.5, d), scene.bodies.length);
  const keys: RasterKey[] = [{ key: '', body: -1, cut: false }];
  const numbers = new Map<string, number>();
  const known = new Map<number, number>();
  const numberOf = (key: string, body: number, cut: boolean): number => {
    const name = `${key}|${+cut}|${ownerOf(scene, body)}`;
    const n = numbers.get(name) ?? keys.push({ key, body, cut }) - 1;
    numbers.set(name, n);
    return n;
  };
  const labelOf = (t: number, g: number): number => {
    const part = (k: number) => (k < 0 ? -1 : (s.body[k] as number) * 2 + (s.cut[k] as number));
    const id = (part(t) + 1) * (2 * scene.bodies.length + 1) + part(g) + 1;
    const old = known.get(id);
    if (old !== undefined) return old;
    const under = t < 0 ? null : scene.fillOf(s.body[t] as number, s.cut[t] === 1);
    const key = g < 0 ? under : (scene.through?.(s.body[g] as number, under) ?? under);
    // Co je vidět zabarvené sklem, patří sklu (je blíž kameře).
    const top = t < 0 || (g >= 0 && key !== under) ? g : t;
    const n = key === null ? 0 : numberOf(key, s.body[top] as number, s.cut[top] === 1);
    known.set(id, n);
    return n;
  };
  const label = new Int32Array(nx * ny);
  for (let i = 0; i < label.length; i++) {
    const [t, g] = [solid[i] as number, glass[i] as number];
    if (t >= 0 || g >= 0) label[i] = labelOf(t, g);
  }
  return { ...r, label, keys };
}
