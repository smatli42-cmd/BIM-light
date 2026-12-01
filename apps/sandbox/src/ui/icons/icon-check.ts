// Kontrola ikon podle pravidel stylu (koncepce rozhraní 6a): rozsah kresby v mřížce 24 s okrajem 2.
// Čisté funkce, bez DOM.
import { ICON_GRID } from './Icon.tsx';

export type Box = [number, number, number, number];
const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g;

/** Koncové body cesty SVG (bez kontrolních bodů a vydutí oblouků) – stačí na kontrolu okraje. */
export function pathPoints(d: string): [number, number][] {
  const pts: [number, number][] = [];
  let x = 0;
  let y = 0;
  for (const [, cmd = '', rest = ''] of d.matchAll(/([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g)) {
    const up = cmd.toUpperCase();
    const n = ARGS[up] ?? 0;
    const nums = (rest.match(NUM) ?? []).map(Number);
    if (n === 0) continue;
    if (nums.length === 0 || nums.length % n !== 0) throw new Error(`špatná cesta „${d}“`);
    const rel = cmd !== up;
    for (let i = 0; i < nums.length; i += n) {
      const a = nums.slice(i, i + n);
      const [px = 0, py = 0] = n === 1 ? [a[0], a[0]] : a.slice(n - 2);
      if (up === 'H') x = (rel ? x : 0) + px;
      else if (up === 'V') y = (rel ? y : 0) + py;
      else [x, y] = [(rel ? x : 0) + px, (rel ? y : 0) + py];
      pts.push([x, y]);
    }
  }
  return pts;
}

/** Obálka jednoho tvaru sady (path „d“, kruh „c:“, obdélník „r:“). */
export function shapeBox(d: string): Box {
  const nums = d.slice(2).split(',').map(Number);
  if (d.startsWith('c:')) {
    const [cx, cy, r] = nums as [number, number, number];
    return [cx - r, cy - r, cx + r, cy + r];
  }
  if (d.startsWith('r:')) {
    const [x, y, w, h] = nums as [number, number, number, number];
    return [x, y, x + w, y + h];
  }
  const pts = pathPoints(d);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export const ICON_MARGIN = 2;
const EPS = 0.05;

/** Tvary, které vybíhají z mřížky 24 přes ochranný okraj 2. */
export function outsideGrid(shapes: readonly string[]): string[] {
  const lo = ICON_MARGIN - EPS;
  const hi = ICON_GRID - ICON_MARGIN + EPS;
  return shapes.filter((d) => {
    const [x0, y0, x1, y1] = shapeBox(d);
    return x0 < lo || y0 < lo || x1 > hi || y1 > hi;
  });
}
