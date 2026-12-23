// Cesta SVG (atribut `d`) jako operátory PDF: všechny příkazy včetně zkrácených křivek a oblouků; oblouk a
// kvadratická křivka se převedou na kubické. Ostatní tvary SVG se nejdřív zapíšou jako cesta.
import { num } from './content.ts';

type Attrs = Readonly<Record<string, string>>;
type P = [number, number];

/** Tvar SVG zapsaný jako cesta; chybný rozměr = null. */
export function shapePath(tag: string, a: Attrs): string | null {
  const n = (k: string) => Number(a[k] ?? 0);
  const ok = (...v: number[]) => v.every(Number.isFinite);
  const oval = (cx: number, cy: number, rx: number, ry: number) =>
    ok(cx, cy, rx, ry)
      ? `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`
      : null;
  if (tag === 'path') return a.d ?? '';
  if (tag === 'circle') return oval(n('cx'), n('cy'), n('r'), n('r'));
  if (tag === 'ellipse') return oval(n('cx'), n('cy'), n('rx'), n('ry'));
  if (tag === 'line')
    return ok(n('x1'), n('y1'), n('x2'), n('y2')) ? `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}` : null;
  if (tag === 'rect') {
    const [x, y, w, h] = [n('x'), n('y'), n('width'), n('height')];
    const rx = Math.min(Number(a.rx ?? a.ry ?? 0), w / 2);
    const ry = Math.min(Number(a.ry ?? a.rx ?? 0), h / 2);
    if (!ok(x, y, w, h, rx, ry)) return null;
    if (!rx || !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`;
    const arc = (dx: number, dy: number) => `a${rx} ${ry} 0 0 1 ${dx} ${dy}`;
    return `M${x + rx} ${y}h${w - 2 * rx}${arc(rx, ry)}v${h - 2 * ry}${arc(-rx, ry)}h${2 * rx - w}${arc(-rx, -ry)}v${2 * ry - h}${arc(rx, -ry)}Z`;
  }
  const pts = (a.points ?? '').trim();
  return pts ? `M${pts}${tag === 'polygon' ? 'Z' : ''}` : '';
}

const COUNT: Readonly<Record<string, number>> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  c: 6,
  s: 4,
  q: 4,
  t: 2,
  a: 7,
  z: 0,
};

/** Rozklad cesty na příkazy; příznaky oblouku smí být psané bez mezer („01“). */
function commands(d: string): { op: string; args: number[] }[] {
  const out: { op: string; args: number[] }[] = [];
  for (const m of d.matchAll(/([a-z])([^a-df-z]*)/gi)) {
    const op = m[1] as string;
    const n = COUNT[op.toLowerCase()];
    if (n === undefined) continue;
    if (!n) {
      out.push({ op, args: [] });
      continue;
    }
    let rest = m[2] as string;
    const args: number[] = [];
    for (;;) {
      const flag = n === 7 && (args.length % 7 === 3 || args.length % 7 === 4);
      const v = (flag ? /^[\s,]*([01])/ : /^[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/i).exec(rest);
      if (!v) break;
      args.push(Number(v[1]));
      rest = rest.slice(v[0].length);
    }
    for (let i = 0; i + n <= args.length; i += n)
      out.push({ op: i && op === 'M' ? 'L' : i && op === 'm' ? 'l' : op, args: args.slice(i, i + n) });
  }
  return out;
}

/** Oblouk elipsy jako kubické křivky (převod koncových bodů na střed podle SVG 1.1, F.6). */
function arc(from: P, a: readonly number[], to: P): number[][] {
  let [rx, ry] = [Math.abs(a[0] as number), Math.abs(a[1] as number)];
  if (!rx || !ry) return [[...from, ...to, ...to]];
  const f = ((a[2] as number) * Math.PI) / 180;
  const [c, s] = [Math.cos(f), Math.sin(f)];
  const [dx, dy] = [(from[0] - to[0]) / 2, (from[1] - to[1]) / 2];
  const [x, y] = [c * dx + s * dy, -s * dx + c * dy];
  const grow = Math.sqrt(Math.max(1, (x / rx) ** 2 + (y / ry) ** 2));
  [rx, ry] = [rx * grow, ry * grow];
  const q = (rx * y) ** 2 + (ry * x) ** 2;
  const k = (a[3] === a[4] ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - q) / (q || 1)));
  const [cx, cy] = [(k * rx * y) / ry, (-k * ry * x) / rx];
  const mid: P = [c * cx - s * cy + (from[0] + to[0]) / 2, s * cx + c * cy + (from[1] + to[1]) / 2];
  const t0 = Math.atan2((y - cy) / ry, (x - cx) / rx);
  let sweep = Math.atan2((-y - cy) / ry, (-x - cx) / rx) - t0;
  if (a[4] && sweep < 0) sweep += 2 * Math.PI;
  if (!a[4] && sweep > 0) sweep -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
  const [d, h] = [sweep / n, (4 / 3) * Math.tan(sweep / n / 4)];
  const at = (u: number, v: number): P => [
    mid[0] + c * rx * u - s * ry * v,
    mid[1] + s * rx * u + c * ry * v,
  ];
  return Array.from({ length: n }, (_, i) => {
    const [p, r] = [t0 + i * d, t0 + (i + 1) * d];
    return [
      ...at(Math.cos(p) - h * Math.sin(p), Math.sin(p) + h * Math.cos(p)),
      ...at(Math.cos(r) + h * Math.sin(r), Math.sin(r) - h * Math.cos(r)),
      ...at(Math.cos(r), Math.sin(r)),
    ];
  });
}

/** Kreslí příkazy cesty; drží běžný bod, počátek úseku a poslední řídicí bod křivky. */
class PathWriter {
  readonly out: string[] = [];
  private cur: P = [0, 0];
  private start: P = [0, 0];
  private ctrl: { kind: 'c' | 'q'; at: P } | null = null;

  private to(op: string, v: readonly number[]): void {
    this.out.push(`${v.map(num).join(' ')} ${op}`);
    this.cur = [v[v.length - 2] as number, v[v.length - 1] as number];
  }

  private curve(kind: 'c' | 'q', c1: P, c2: P, end: P): void {
    const from = this.cur;
    const cubic = (e: P): P => [e[0] + ((c1[0] - e[0]) * 2) / 3, e[1] + ((c1[1] - e[1]) * 2) / 3];
    this.to('c', kind === 'c' ? [...c1, ...c2, ...end] : [...cubic(from), ...cubic(end), ...end]);
    this.ctrl = { kind, at: kind === 'c' ? c2 : c1 };
  }

  private mirror(kind: 'c' | 'q'): P {
    const c = this.ctrl?.kind === kind ? this.ctrl.at : this.cur;
    return [2 * this.cur[0] - c[0], 2 * this.cur[1] - c[1]];
  }

  step(op: string, a: readonly number[]): void {
    const low = op.toLowerCase();
    const [ox, oy] = op === low ? this.cur : [0, 0];
    const p = (i: number): P => [(a[i] as number) + ox, (a[i + 1] as number) + oy];
    if (low === 'c') return this.curve('c', p(0), p(2), p(4));
    if (low === 's') return this.curve('c', this.mirror('c'), p(0), p(2));
    if (low === 'q') return this.curve('q', p(0), p(0), p(2));
    if (low === 't') return this.curve('q', this.mirror('q'), this.mirror('q'), p(0));
    this.ctrl = null;
    if (low === 'm') {
      this.to('m', p(0));
      this.start = this.cur;
    } else if (low === 'l') this.to('l', p(0));
    else if (low === 'h') this.to('l', [(a[0] as number) + ox, this.cur[1]]);
    else if (low === 'v') this.to('l', [this.cur[0], (a[0] as number) + oy]);
    else if (low === 'a') arc(this.cur, a, p(5)).forEach((v) => this.to('c', v));
    else {
      this.out.push('h');
      this.cur = this.start;
    }
  }
}

export function pathOps(d: string): string {
  const w = new PathWriter();
  for (const { op, args } of commands(d)) w.step(op, args);
  return w.out.join('\n');
}
