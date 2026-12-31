// Svaření obrysů, které na sebe navazují jen na chybu výpočtu: vrcholy bližší než STITCH se sjednotí a vrchol ležící
// u cizí hrany se do ní vloží. Pod obecným úhlem leží roh stupně o miliontiny mm vedle hrany podesty; sjednocení by
// mezi nimi nechalo neviditelnou mezeru a plocha by se rozpadla (revize neměnnosti 2026-12-29).
import type { Vec2 } from '../geometry/index.ts';
import { PointGrid } from '../geometry/point-grid.ts';

type Ring = readonly Vec2[];
/** Vzdálenost (mm), pod kterou jde o totéž místo. */
const STITCH = 1e-3;

/** Body na mřížce: totéž místo hledá jen v sousedních polích. */
class Points {
  private readonly cells = new Map<string, Vec2[]>();
  readonly all: Vec2[] = [];

  /** Dosavadní bod na stejném místě, jinak se bod přidá. */
  take(p: Vec2): Vec2 {
    const [i, j] = [Math.floor(p.x), Math.floor(p.y)];
    for (const a of [i - 1, i, i + 1])
      for (const b of [j - 1, j, j + 1])
        for (const q of this.cells.get(`${a},${b}`) ?? [])
          if (Math.hypot(q.x - p.x, q.y - p.y) < STITCH) return q;
    const key = `${i},${j}`;
    this.cells.set(key, [...(this.cells.get(key) ?? []), p]);
    this.all.push(p);
    return p;
  }
}

/** Vrcholy těsně u hrany a–b (ne přesně na ní – s těmi si knihovna poradí), seřazené po hraně. */
function besideEdge(all: readonly Vec2[], grid: PointGrid, a: Vec2, b: Vec2): Vec2[] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const len = Math.hypot(dx, dy);
  const at = (p: Vec2) => ((p.x - a.x) * dx + (p.y - a.y) * dy) / len;
  const off = (p: Vec2) => ((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
  const [x0, x1, y0, y1] = [Math.min(a.x, b.x) - 1, Math.max(a.x, b.x) + 1, Math.min(a.y, b.y) - 1, Math.max(a.y, b.y) + 1]; // prettier-ignore
  // Pořadí jako v seznamu: dva vrcholy ve stejné vzdálenosti od začátku hrany se nesmí prohodit.
  const near = grid.near(a, b).sort((i, j) => i - j);
  return near
    .map((i) => all[i] as Vec2)
    .filter((p) => {
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) return false;
      const o = off(p);
      return o !== 0 && Math.abs(o) < STITCH && at(p) > STITCH && at(p) < len - STITCH;
    })
    .sort((p, q) => at(p) - at(q));
}

/** Obrysy se společnými vrcholy v dotyku; obrysy v osách a bez chyby výpočtu zůstanou beze změny. */
export function stitched(rings: readonly Ring[]): Vec2[][] {
  const points = new Points();
  const same = rings.map((r) =>
    r.map((p) => points.take(p)).filter((p, i, a) => p !== a[(i + 1) % a.length]),
  );
  const grid = new PointGrid(points.all);
  return same.map((r) =>
    r.flatMap((a, i) => [a, ...besideEdge(points.all, grid, a, r[(i + 1) % r.length] as Vec2)]),
  );
}
