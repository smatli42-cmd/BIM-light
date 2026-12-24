// Barevné plochy z obrazu (raster.ts): souvislé oblasti jedné barvy a jednoho prvku se obtáhnou, hranice dvou sousedů se zjednoduší
// jednou pro oba (nevznikne mezera ani přesah) a přichytí se na čáry kresby. Oblast s dírami je jeden mnohoúhelník –
// díra je s obrysem spojená řezem nulové šířky.
import type { Vec2 } from '../geometry/index.ts';
import type { Chain } from './chain-lines.ts';
import { rasterize, type Raster } from './raster.ts';
import { seamStrip } from './seams.ts';
import { simplify } from './simplify.ts';
import { sheetSides, snapper } from './snap.ts';
import type { LineScene, Rect2, VisibleRegion } from './types.ts';
import type { LineField } from './visible-lines.ts';

/** Oblast menší než tolik bodů obrazu je zbytek – převezme barvu souseda. */
const SPECK = 6;
/** Odchylka zjednodušené hranice (body obrazu). */
const LOOSE = 0.7;
/** Přichycení na roh čáry a na čáru (body obrazu). */
const SNAP = 2;
const SNAP_SIDE = 1.5;

/** Souvislé oblasti: číslo oblasti v každém bodě. */
function components(r: Raster): { comp: Int32Array; label: number[]; size: number[] } {
  const comp = new Int32Array(r.label.length).fill(-1);
  const [label, size, stack]: [number[], number[], number[]] = [[], [], []];
  const take = (k: number, n: number, l: number) => {
    if (comp[k] !== -1 || r.label[k] !== l) return;
    comp[k] = n;
    stack.push(k);
  };
  for (let i = 0; i < comp.length; i++) {
    if (comp[i] !== -1) continue;
    const [n, l] = [label.length, r.label[i] as number];
    let count = 0;
    comp[i] = n;
    stack.push(i);
    while (stack.length) {
      const c = stack.pop() as number;
      count++;
      const x = c % r.nx;
      if (x > 0) take(c - 1, n, l);
      if (x < r.nx - 1) take(c + 1, n, l);
      if (c >= r.nx) take(c - r.nx, n, l);
      if (c + r.nx < comp.length) take(c + r.nx, n, l);
    }
    label.push(l);
    size.push(count);
  }
  return { comp, label, size };
}

/** Drobné oblasti přebarví podle souseda, nejraději téže barvy. */
function withoutSpecks(r: Raster): Raster {
  const { comp, size } = components(r);
  const label = r.label.slice();
  for (let i = 1; i < label.length; i++) {
    if ((size[comp[i] as number] as number) >= SPECK) continue;
    const near = [i - 1, i - r.nx, i + 1, i + r.nx].filter(
      (k) => k >= 0 && k < label.length && (size[comp[k] as number] as number) >= SPECK,
    );
    const color = (k: number) => r.keys[r.label[k] as number]?.key;
    const from = near.find((k) => color(k) === color(i)) ?? near[0];
    label[i] = label[from ?? i - 1] as number;
  }
  return { ...r, label };
}

/** Kraj oblasti: body mřížky (rohy bodů obrazu) za sebou, oblast vlevo. */
function loopsOf(comp: Int32Array, nx: number, count: number): number[][][] {
  const W = nx + 1;
  const loops: number[][][] = Array.from({ length: count }, () => []);
  const done = new Uint8Array(comp.length);
  const at = (x: number, y: number) => comp[y * nx + x] as number;
  const ny = comp.length / nx;
  for (let i = 0; i < comp.length; i++) {
    const [x, y] = [i % nx, Math.floor(i / nx)];
    const c = comp[i] as number;
    // Spodní strana bodu je kraj a ještě ji nikdo neprošel.
    if (y === 0 || at(x, y - 1) === c || done[i]) continue;
    const loop: number[] = [];
    let [px, py, dir] = [x, y, 0];
    do {
      loop.push(py * W + px);
      if (dir === 0) done[py * nx + px] = 1;
      [px, py] = step(px, py, dir);
      const own = (ax: number, ay: number) => ax >= 0 && ay >= 0 && ax < nx && ay < ny && at(ax, ay) === c;
      dir = turn(px, py, dir, own);
    } while (px !== x || py !== y || dir !== 0);
    (loops[c] as number[][]).push(loop);
  }
  return loops;
}

/** Směry: 0 vpravo, 1 nahoru, 2 vlevo, 3 dolů. */
const step = (x: number, y: number, d: number): [number, number] =>
  d === 0 ? [x + 1, y] : d === 1 ? [x, y + 1] : d === 2 ? [x - 1, y] : [x, y - 1];

/** Další směr podél kraje: oblast zůstává vlevo; na rohu dotýkajících se bodů se zatáčí vlevo (oblast souvisí stranou). */
function turn(x: number, y: number, dir: number, own: (x: number, y: number) => boolean): number {
  // Body kolem rohu (x, y): vlevo vpředu a vpravo vpředu podle směru.
  const cell = (d: number): [number, number] =>
    d === 0 ? [x, y] : d === 1 ? [x - 1, y] : d === 2 ? [x - 1, y - 1] : [x, y - 1];
  const left = own(...cell(dir));
  const right = own(...cell((dir + 3) % 4));
  if (!left) return (dir + 1) % 4;
  return right ? (dir + 3) % 4 : dir;
}

/** Schody mřížky nahradí středy jejich stran: šikmá hranice je pak rovná; konce se rovnou přichytí. */
function softened(p: readonly Vec2[], snap: (p: Vec2) => Vec2): Vec2[] {
  const mid = p.slice(1).map((b, i) => {
    const a = p[i] as Vec2;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  });
  return [snap(p[0] as Vec2), ...mid, snap(p[p.length - 1] as Vec2)];
}

/** Zjednodušené kraje; společnou hranici dvou oblastí spočítá jednou. */
function outliner(
  r: Raster,
  comp: Int32Array,
  snap: (p: Vec2) => Vec2,
  found: (a: number, b: number, path: readonly Vec2[]) => void,
) {
  const W = r.nx + 1;
  const shared = new Map<string, Vec2[]>();
  const point = (n: number): Vec2 => ({ x: r.x0 + (n % W) * r.dot, y: r.y0 + Math.floor(n / W) * r.dot });
  const cell = (x: number, y: number) =>
    x < 0 || y < 0 || x >= r.nx || y * r.nx >= comp.length ? -1 : (comp[y * r.nx + x] as number);
  /** Roh, kde se stýkají aspoň tři hranice. */
  const node = (n: number): boolean => {
    const [x, y] = [n % W, Math.floor(n / W)];
    const [a, b, c, d] = [cell(x - 1, y - 1), cell(x, y - 1), cell(x, y), cell(x - 1, y)];
    return +(a !== b) + +(b !== c) + +(c !== d) + +(d !== a) > 2;
  };
  const path = (nodes: readonly number[]): Vec2[] => {
    const [a, b] = [nodes[0] as number, nodes[nodes.length - 1] as number];
    const second = nodes[1] as number;
    const last = nodes[nodes.length - 2] as number;
    const flip = a > b || (a === b && second > last);
    const seq = flip ? [...nodes].reverse() : nodes;
    const id = `${seq[0]},${seq[1]},${seq[seq.length - 1]}`;
    let pts = shared.get(id);
    if (!pts) {
      pts = simplify(softened(seq.map(point), snap).map(snap), LOOSE * r.dot);
      shared.set(id, pts);
      const [n, step] = [
        Math.min(seq[0] as number, seq[1] as number),
        Math.abs((seq[1] as number) - (seq[0] as number)),
      ];
      const [x, y] = [n % W, Math.floor(n / W)];
      found(cell(x, y), step === 1 ? cell(x, y - 1) : cell(x - 1, y), pts);
    }
    return flip ? [...pts].reverse() : pts;
  };
  return (loop: readonly number[]): Vec2[] => {
    let start = loop.findIndex(node);
    // Kraj bez uzlu: začne se v nejmenším rohu, aby oba sousedé začali stejně.
    if (start < 0) start = loop.indexOf(loop.reduce((m, n) => Math.min(m, n), Infinity));
    const turned = [...loop.slice(start), ...loop.slice(0, start), loop[start] as number];
    const out: Vec2[] = [];
    let from = 0;
    for (let k = 1; k < turned.length; k++) {
      if (k < turned.length - 1 && !node(turned[k] as number)) continue;
      out.push(...path(turned.slice(from, k + 1)).slice(0, -1));
      from = k;
    }
    return out;
  };
}

const areaOf = (p: readonly Vec2[]) =>
  p.reduce((s, a, i) => {
    const b = p[(i + 1) % p.length] as Vec2;
    return s + (a.x * b.y - b.x * a.y) / 2;
  }, 0);

/** Napojí díru na obrys nejkratší spojnicí. */
function bridge(outer: Vec2[], hole: readonly Vec2[]): Vec2[] {
  let [best, i0, j0] = [Infinity, 0, 0];
  outer.forEach((p, i) =>
    hole.forEach((q, j) => {
      const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
      if (d < best) [best, i0, j0] = [d, i, j];
    }),
  );
  const ring = [...hole.slice(j0), ...hole.slice(0, j0 + 1)];
  return [...outer.slice(0, i0 + 1), ...ring, ...outer.slice(i0)];
}

/** Viditelné plochy s barvou; `chains` = čáry, na které se kraje přichytí. */
export function visibleRegions(
  field: LineField,
  scene: LineScene,
  box: Rect2,
  chains: readonly Chain[],
): VisibleRegion[] {
  const r = withoutSpecks(rasterize(field.soup, scene, box));
  const { comp, label } = components(r);
  const guides = sheetSides(scene);
  const [out, seams]: [VisibleRegion[], VisibleRegion[]] = [[], []];
  const keyOf = (c: number) => (c < 0 || !label[c] ? undefined : r.keys[label[c] as number]);
  const snap = snapper(chains, guides, SNAP * r.dot, SNAP_SIDE * r.dot);
  const trace = outliner(r, comp, snap, (a, b, path) => {
    const [k, other] = [keyOf(a), keyOf(b)];
    const points = k && k.key === other?.key ? seamStrip(path, r.dot) : null;
    if (k && points) seams.push({ ...k, points });
  });
  loopsOf(comp, r.nx, label.length).forEach((loops, c) => {
    const k = keyOf(c);
    if (!k) return;
    const rings = loops.map(trace).filter((p) => p.length > 2);
    const outer = rings.filter((p) => areaOf(p) > 0).sort((a, b) => areaOf(b) - areaOf(a))[0];
    if (!outer) return;
    const points = rings.filter((p) => areaOf(p) < 0).reduce((o, h) => bridge(o, h), outer);
    out.push({ ...k, points });
  });
  return [...seams, ...out];
}
