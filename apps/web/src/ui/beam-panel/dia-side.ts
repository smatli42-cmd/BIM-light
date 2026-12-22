// Schéma trámu z boku (maketa panelu trámů, část 3): skutečný sklon a zakončení, délka zkrácená dvěma čárkami,
// výšky konců nad podlažím, délka osy a sklon. Tvar trámu používají i dlaždice zakončení (dia-cuts.ts).
import type { BeamVAlign } from '@bim-light/core';
import {
  arc,
  dec1,
  diagram,
  dim,
  ground,
  hotLine,
  line,
  mm,
  poly,
  rad,
  spot,
  text,
} from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';

/** Směr řezu konce na obrázku (px, y dolů); null = kolmo k ose. */
export type CutLine = P2 | null;

export interface Shape {
  /** Rohy: A dole, B dole, B nahoře, A nahoře. */
  readonly pts: readonly [P2, P2, P2, P2];
  /** Směr osy a kolmice nahoru. */
  readonly u: P2;
  readonly n: P2;
}

const along = (p: P2, d: P2, k: number): P2 => [p[0] + d[0] * k, p[1] + d[1] * k];

/** Trám tloušťky `t` na ose A → B se zakončením obou konců; `v` = kde v trámu osa leží. */
export function beamShape(a: P2, b: P2, t: number, cuts: readonly [CutLine, CutLine], v: BeamVAlign): Shape {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const n: P2 = [u[1], -u[0]];
  const up = { top: 0, center: t / 2, bottom: t }[v];
  const corner = (end: P2, cut: CutLine, off: number): P2 => {
    const c = cut ?? n;
    const k = c[0] * n[0] + c[1] * n[1];
    // Řez skoro podél trámu by ho protáhl přes celý obrázek.
    const safe = Math.abs(k) < 0.28 ? 0.28 * Math.sign(k || 1) : k;
    return along(end, c, off / safe);
  };
  const [ca, cb] = cuts;
  return { pts: [corner(a, ca, up - t), corner(b, cb, up - t), corner(b, cb, up), corner(a, ca, up)], u, n };
}

export interface SideInput {
  /** Sklon osy od začátku ke konci (°, záporný = konec je níž). */
  readonly slope: number;
  readonly z1: number;
  readonly z2: number;
  /** Délka osy; null = ještě není známá (nový trám) – kóty délky a sklonu se vynechají. */
  readonly length: number | null;
  readonly v: BeamVAlign;
  readonly h: number;
  readonly cutA: CutLine;
  readonly cutB: CutLine;
}

/** Osa trámu na obrázku. */
function axisOf(slope: number, w: number, base: number): [P2, P2] {
  const a = rad(slope);
  const [room, rise] = [w - 118, base - 47];
  const l = Math.min(room / Math.max(0.12, Math.cos(a)), rise / Math.max(0.12, Math.abs(Math.sin(a))), 170);
  const [dx, dy] = [l * Math.cos(a), l * Math.sin(a)];
  const start: P2 = [(w - dx) / 2 + 4, base - 20 + Math.min(0, dy)];
  return [start, [start[0] + dx, start[1] - dy]];
}

/** Dvě čárky přes trám: délka na obrázku je zkrácená. */
function breakMarks(s: Shape, a: P2, b: P2, t: number, v: BeamVAlign): string {
  const off = { top: -t / 2, center: 0, bottom: t / 2 }[v];
  const m = along([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s.n, off);
  return [-2.2, 2.2]
    .map((k) => along(m, s.u, k))
    .map((p) => line('brk', along(p, s.n, -(t / 2 + 3)), along(p, s.n, t / 2 + 3)))
    .join('');
}

function heights(o: SideInput, a: P2, b: P2, base: number): string {
  const [xa, xb] = [a[0] - 16, b[0] + 17];
  return (
    dim([xa, base], [xa, a[1]], mm(o.z1), {
      at: [xa - 5, (base + a[1]) / 2],
      anchor: 'end',
      k: 'z1',
      ext: [[[xa - 4, a[1]], a]],
    }) +
    dim([xb, base], [xb, b[1]], mm(o.z2), {
      at: [xb + 5, (base + b[1]) / 2],
      anchor: 'start',
      k: 'z2',
      ext: [[[xb + 4, b[1]], b]],
    })
  );
}

function lengthAndSlope(o: SideInput, s: Shape, a: P2, b: P2, t: number): string {
  if (o.length === null) return '';
  const lo = t + 9;
  const len = dim(along(a, s.n, lo), along(b, s.n, lo), mm(o.length), { side: -8, result: true, k: 'len' });
  if (Math.abs(o.slope) <= 3 || Math.abs(o.slope) >= 87) return len;
  const label = `${dec1(Math.abs(o.slope))}°`;
  // Úhel leží pod trámem: u stoupajícího u začátku, u klesajícího u konce.
  const [p, dir, to] = o.slope > 0 ? [a, 1, o.slope] : [b, -1, 180 + o.slope];
  const from = o.slope > 0 ? 0 : 180;
  return `${len}${line('e', p, [p[0] + dir * 40, p[1]])}${arc(p, 30, [from, to], label, { k: 'slope', gap: 14 })}`;
}

export function sidePicture(o: SideInput, w: number, h: number): string {
  const base = h - 15;
  const t = Math.max(9, Math.min(18, o.h / 13));
  const [a, b] = axisOf(o.slope, w, base);
  const s = beamShape(a, b, t, [o.cutA, o.cutB], o.v);
  const [a0, b0, b1, a1] = s.pts;
  const drop = o.v === 'top' && Math.abs(o.slope) < 12 ? t : 0;
  const body =
    ground(w, base) +
    poly('m', s.pts) +
    breakMarks(s, a, b, t, o.v) +
    line('ax', along(a, s.u, -7), along(b, s.u, 7)) +
    hotLine('cutA', a0, a1) +
    hotLine('cutB', b0, b1) +
    `<g data-d="pa"><g data-d="z1">${spot(a, 'on', 3.2)}</g></g>` +
    `<g data-d="pb"><g data-d="z2">${spot(b, 'on', 3.2)}</g></g>` +
    text([a[0] + 2, a[1] + 14 + drop], 'A') +
    text([b[0] + 7, b[1] - 5], 'B') +
    heights(o, a, b, base) +
    lengthAndSlope(o, s, a, b, t);
  return diagram(w, h, body, `Boční pohled, sklon ${dec1(Math.abs(o.slope))}°`);
}
