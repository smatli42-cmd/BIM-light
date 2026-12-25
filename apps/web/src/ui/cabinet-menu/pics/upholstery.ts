// Obrázky funkcí: čalouněná plocha se vzorem (hladké, lem, kanály, čtverce, kosočtverce s knoflíky, ušák).
import { D, E, n1, R } from './base.ts';

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly st: number;
}
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const channel = (st: number, size: number) => n1(Math.min(3 * st, size / 2.2));

const columns = ({ x, y, w, h, st }: Box, n: number) =>
  seq(n)
    .map((i) => R(x + (w * i) / n + 0.5, y + 0.8, w / n - 1, h - 1.6, 'ch', channel(st, w / n)))
    .join('');
const rows = ({ x, y, w, h, st }: Box, n: number) =>
  seq(n)
    .map((i) => R(x + 0.8, y + (h * i) / n + 0.5, w - 1.6, h / n - 1, 'ch', channel(st, h / n)))
    .join('');

/** Počet polí vzoru vodorovně a svisle. */
function cells({ w, h, st }: Box): [number, number] {
  const cell = Math.max(9 * st, 6);
  return [Math.max(2, Math.round(w / cell)), Math.max(1, Math.round(h / cell))];
}

function squares(b: Box): string {
  const [nx, ny] = cells(b);
  const [dx, dy] = [b.w / nx, b.h / ny];
  return seq(nx)
    .flatMap((i) =>
      seq(ny).map((j) => R(b.x + dx * i + 0.5, b.y + dy * j + 0.5, dx - 1, dy - 1, 'ch', n1(2 * b.st))),
    )
    .join('');
}

function diamonds(b: Box): string {
  const [nx, ny] = cells(b);
  const [dx, dy] = [b.w / nx, b.h / ny];
  const knob = (x: number, y: number) => E(x, y, n1(1.2 * b.st), n1(1.2 * b.st), 'cb');
  let [lines, knobs] = ['', ''];
  for (const i of seq(nx + 1))
    for (const j of seq(ny + 1)) {
      const [px, py] = [b.x + dx * i, b.y + dy * j];
      const inside = i < nx && j < ny;
      if (inside)
        lines += `M${n1(px)} ${n1(py)}l${n1(dx)} ${n1(dy)}M${n1(px + dx)} ${n1(py)}l${n1(-dx)} ${n1(dy)}`;
      if (i && j && inside) knobs += knob(px, py);
      if (inside) knobs += knob(px + dx / 2, py + dy / 2);
    }
  return D(lines, 'cl') + knobs;
}

function wingback({ x, y, w, h }: Box): string {
  const at = (px: number, py: number) => `${n1(x + w * px)} ${n1(y + h * py)}`;
  const by = (px: number, py: number) => `${n1(w * px)} ${n1(h * py)}`;
  const shell =
    `M${at(0, 1)}V${n1(y + h * 0.42)}c${by(-0.04, -0.3)} ${by(0.12, -0.2)} ${by(0.16, -0.26)}` +
    `C${at(0.3, -0.06)} ${at(0.7, -0.06)} ${at(0.84, 0.16)}` +
    `c${by(0.04, 0.06)} ${by(0.2, -0.04)} ${by(0.16, 0.26)}V${n1(y + h)}Z`;
  const seams = `M${at(0.17, 1)}V${n1(y + h * 0.3)}M${at(0.83, 1)}V${n1(y + h * 0.3)}`;
  return D(shell, 'cs') + D(seams, 'cl') + R(x + w * 0.24, y + h * 0.2, w * 0.52, h * 0.7, 'ch', 4);
}

/** Čalouněná plocha se vzorem; st = zmenšení vzoru. */
export function cushion(kind: string, x: number, y: number, w: number, h: number, st = 1): string {
  const b = { x, y, w, h, st };
  if (kind === 'usak') return wingback(b);
  const r = Math.min(4, h / 4) * st;
  const base = R(x, y, w, h, 'cs', n1(r));
  if (kind === 'hladke') return base + R(x + 2, y + 1.6, w - 4, Math.max(2, h * 0.22), 'ch', n1(r * 0.6));
  if (kind === 'lem') return base + R(x + 2.4, y + 2.4, w - 4.8, h - 4.8, 'cl', n1(r * 0.7));
  if (kind === 'svisle') return base + columns(b, Math.max(3, Math.round(w / (7 * st))));
  if (kind === 'vodorovne') return base + rows(b, Math.max(2, Math.round(h / (7 * st))));
  if (kind === 'ctverce') return base + squares(b);
  return base + (kind === 'kosoctverce' ? diamonds(b) : '');
}
