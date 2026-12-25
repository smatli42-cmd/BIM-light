// Odděluje dva body terénní hrana? Skok výšky přes hranu nebo zídku není chyba (navrh-teren 3.2).
type XY = readonly [number, number];
type Line = readonly { readonly e: number; readonly n: number }[];

const CELL = 5;
/** Do téhle vzdálenosti bod leží na čáře (m). */
const NEAR = 0.05;
const side = (a: XY, b: XY, p: XY) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

/** Hledání úseček v přihrádkách. */
export class EdgeWalls {
  private readonly cells = new Map<string, (readonly [XY, XY, number])[]>();
  readonly empty: boolean;

  constructor(lines: readonly Line[]) {
    this.empty = !lines.length;
    lines.forEach((l, line) =>
      l.forEach((v, i) => {
        const u = l[i - 1];
        if (!u) return;
        const s = [[u.e, u.n], [v.e, v.n], line] as const; // prettier-ignore
        for (const k of this.along(s[0], s[1])) {
          const list = this.cells.get(k);
          if (list) list.push(s);
          else this.cells.set(k, [s]);
        }
      }),
    );
  }

  /** Přihrádky, kterými úsečka vede. */
  private along(a: XY, b: XY): Set<string> {
    const out = new Set<string>();
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / CELL));
    const c = (v: number) => Math.floor(v / CELL);
    for (let i = 0; i < steps; i++) {
      const at = (k: number): XY => [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps];
      const [p, q] = [at(i), at(i + 1)];
      for (let x = c(Math.min(p[0], q[0])); x <= c(Math.max(p[0], q[0])); x++)
        for (let y = c(Math.min(p[1], q[1])); y <= c(Math.max(p[1], q[1])); y++) out.add(`${x} ${y}`);
    }
    return out;
  }

  /** Vede mezi body čára? Bod přímo na čáře oddělený není. */
  between(p: XY, q: XY): boolean {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (const k of this.along(p, q))
      for (const [a, b] of this.cells.get(k) ?? []) {
        const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [sp, sq] = [side(a, b, p) / (size || 1), side(a, b, q) / (size || 1)];
        const [sa, sb] = [side(p, q, a) / (len || 1), side(p, q, b) / (len || 1)];
        if (Math.min(Math.abs(sp), Math.abs(sq)) > NEAR && sp > 0 !== sq > 0 && sa > 0 !== sb > 0)
          return true;
      }
    return false;
  }

  /** Čáry, na kterých bod leží. */
  on([e, n]: XY): Set<number> {
    const out = new Set<number>();
    for (const [a, b, line] of this.cells.get(`${Math.floor(e / CELL)} ${Math.floor(n / CELL)}`) ?? []) {
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const k = Math.min(1, Math.max(0, ((e - a[0]) * dx + (n - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(e - a[0] - dx * k, n - a[1] - dy * k) <= NEAR) out.add(line);
    }
    return out;
  }
}
