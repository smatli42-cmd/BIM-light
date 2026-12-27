// Obrysy SVG (atyp A6): atribut `d` a základní tvary jako úseky (přímka nebo kubická křivka), rozklad na body.
import type { Vec2 } from '../geometry/index.ts';
import { refuse } from './types.ts';

/** Úsek do bodu `to`; s řídicími body je to kubická křivka. */
export interface Seg {
  readonly to: Vec2;
  readonly c?: readonly [Vec2, Vec2];
}
export interface SubPath {
  readonly start: Vec2;
  readonly segs: Seg[];
  closed: boolean;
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
const NUMBER = /[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/y;
const FLAG = /[\s,]*([01])/y;
const LIMIT = 1e7;

/** Čte čísla cesty jedno po druhém (vlajky oblouku smí být slepené). */
class Reader {
  at = 0;
  readonly s: string;
  constructor(s: string) {
    this.s = s;
  }
  private take(re: RegExp): number | null {
    re.lastIndex = this.at;
    const m = re.exec(this.s);
    if (!m) return null;
    this.at = re.lastIndex;
    return Number(m[1]);
  }
  command(): string | null {
    while (/[\s,]/.test(this.s[this.at] ?? '')) this.at++;
    const ch = this.s[this.at];
    if (ch === undefined || !/[a-z]/i.test(ch)) return null;
    this.at++;
    return ch;
  }
  args(cmd: string): number[] | null {
    const out: number[] = [];
    for (let i = 0; i < (COUNT[cmd] ?? 0); i++) {
      const v = this.take(cmd === 'a' && (i === 3 || i === 4) ? FLAG : NUMBER);
      if (v === null) return i ? refuse('SVG je poškozené (cesta má neúplná čísla).') : null;
      if (Math.abs(v) > LIMIT) refuse('SVG má příliš velké souřadnice.');
      out.push(v);
    }
    return out;
  }
  get done(): boolean {
    return !this.s.slice(this.at).trim();
  }
}

const mix = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const quad = (a: Vec2, c: Vec2, to: Vec2): Seg => ({ to, c: [mix(a, c, 2 / 3), mix(to, c, 2 / 3)] });

/** Oblouk elipsy jako kubické křivky (SVG 1.1, F.6). */
export function arcSegs(
  a: Vec2,
  rx0: number,
  ry0: number,
  deg: number,
  big: boolean,
  sweep: boolean,
  b: Vec2,
): Seg[] {
  let [rx, ry] = [Math.abs(rx0), Math.abs(ry0)];
  if (!rx || !ry || (a.x === b.x && a.y === b.y)) return [{ to: b }];
  const [cos, sin] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const [dx, dy] = [(a.x - b.x) / 2, (a.y - b.y) / 2];
  const [x1, y1] = [cos * dx + sin * dy, cos * dy - sin * dx];
  const grow = Math.sqrt(Math.max(1, (x1 / rx) ** 2 + (y1 / ry) ** 2));
  [rx, ry] = [rx * grow, ry * grow];
  const den = (rx * y1) ** 2 + (ry * x1) ** 2;
  const k = Math.sqrt(Math.max(0, ((rx * ry) ** 2 - den) / den)) * (big === sweep ? -1 : 1);
  const [cx, cy] = [(k * rx * y1) / ry, (-k * ry * x1) / rx];
  const t0 = Math.atan2((y1 - cy) / ry, (x1 - cx) / rx);
  let span = Math.atan2((-y1 - cy) / ry, (-x1 - cx) / rx) - t0;
  if (sweep && span < 0) span += 2 * Math.PI;
  if (!sweep && span > 0) span -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 2) - 1e-9));
  const h = (4 / 3) * Math.tan(span / n / 4);
  const mid = mix(a, b, 0.5);
  const at = (ex: number, ey: number): Vec2 => {
    const [px, py] = [rx * ex + cx, ry * ey + cy];
    return { x: mid.x + cos * px - sin * py, y: mid.y + sin * px + cos * py };
  };
  return Array.from({ length: n }, (_, i): Seg => {
    const [p, q] = [t0 + (span * i) / n, t0 + (span * (i + 1)) / n];
    return {
      to: i === n - 1 ? b : at(Math.cos(q), Math.sin(q)),
      c: [
        at(Math.cos(p) - h * Math.sin(p), Math.sin(p) + h * Math.cos(p)),
        at(Math.cos(q) + h * Math.sin(q), Math.sin(q) - h * Math.cos(q)),
      ],
    };
  });
}

/** Obrysy z atributu `d`. */
export function pathOf(d: string): SubPath[] {
  const r = new Reader(d);
  const out: SubPath[] = [];
  let [p, start]: [Vec2, Vec2] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  let ctrl: { p: Vec2; kind: 'c' | 'q' } | null = null;
  let cur: SubPath | null = null;
  const open = (): SubPath => {
    if (!cur) out.push((cur = { start: p, segs: [], closed: false }));
    return cur;
  };
  const add = (...segs: Seg[]) => {
    open().segs.push(...segs);
    p = (segs[segs.length - 1] as Seg).to;
  };
  const step = (cmd: string, rel: boolean, a: readonly number[]) => {
    const [ox, oy] = rel ? [p.x, p.y] : [0, 0];
    const pt = (i: number): Vec2 => ({ x: (a[i] ?? 0) + ox, y: (a[i + 1] ?? 0) + oy });
    const mirror = (kind: 'c' | 'q'): Vec2 =>
      ctrl?.kind === kind ? { x: 2 * p.x - ctrl.p.x, y: 2 * p.y - ctrl.p.y } : p;
    let next: typeof ctrl = null;
    if (cmd === 'm') {
      cur = null;
      p = start = pt(0);
    } else if (cmd === 'l') add({ to: pt(0) });
    else if (cmd === 'h') add({ to: { x: (a[0] ?? 0) + ox, y: p.y } });
    else if (cmd === 'v') add({ to: { x: p.x, y: (a[0] ?? 0) + oy } });
    else if (cmd === 'c' || cmd === 's') {
      const [c1, c2, to] = cmd === 'c' ? [pt(0), pt(2), pt(4)] : [mirror('c'), pt(0), pt(2)];
      add({ to, c: [c1, c2] });
      next = { p: c2, kind: 'c' };
    } else if (cmd === 'q' || cmd === 't') {
      const [c, to] = cmd === 'q' ? [pt(0), pt(2)] : [mirror('q'), pt(0)];
      add(quad(p, c, to));
      next = { p: c, kind: 'q' };
    } else if (cmd === 'a') add(...arcSegs(p, a[0] ?? 0, a[1] ?? 0, a[2] ?? 0, !!a[3], !!a[4], pt(5)));
    ctrl = next;
  };
  for (let raw = r.command(); raw !== null; raw = r.command()) {
    let cmd = raw.toLowerCase();
    const rel = raw === cmd;
    if (COUNT[cmd] === undefined) refuse('SVG je poškozené (neznámý příkaz cesty).');
    if (cmd === 'z') {
      if (cur) (cur as SubPath).closed = true;
      cur = null;
      p = start;
      ctrl = null;
      continue;
    }
    for (let a = r.args(cmd), n = 0; a; a = r.args(cmd), n++) {
      step(cmd, rel, a);
      // Další dvojice za `m` jsou přímky.
      if (cmd === 'm') cmd = 'l';
      if (n > 100_000) refuse('SVG má příliš složitou cestu.');
    }
  }
  if (!r.done) refuse('SVG je poškozené (cesta nejde přečíst).');
  return out.filter((s) => s.segs.length);
}

/** Body úseků; křivka na tolik dílů, aby odchylka nepřesáhla `tol`. */
export function flatten(s: SubPath, tol: number): Vec2[] {
  const out: Vec2[] = [s.start];
  let a = s.start;
  for (const { to, c } of s.segs) {
    if (c) {
      const [p, q] = c;
      const bend = Math.max(
        Math.hypot(a.x - 2 * p.x + q.x, a.y - 2 * p.y + q.y),
        Math.hypot(p.x - 2 * q.x + to.x, p.y - 2 * q.y + to.y),
      );
      const n = Math.min(64, Math.max(1, Math.ceil(Math.sqrt((0.75 * bend) / tol))));
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const [x, y, z] = [mix(a, p, t), mix(p, q, t), mix(q, to, t)];
        out.push(mix(mix(x, y, t), mix(y, z, t), t));
      }
    }
    out.push(to);
    a = to;
  }
  const last = out[out.length - 1] as Vec2;
  if (out.length > 1 && Math.hypot(last.x - s.start.x, last.y - s.start.y) < tol * 1e-3) out.pop();
  return out;
}
