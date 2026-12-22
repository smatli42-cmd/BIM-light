// Zaoblená hrana přivrácená jen z jedné strany: kreslí ji obrys zaoblení. Na místech, kde obrys přeskakuje z jedné
// strany zaoblení na druhou, by ale zbyla mezera – tam se nakreslí hrana sama.
import { partOf, type Candidate } from './candidates.ts';
import type { VisibleLine } from './types.ts';
import { visibleParts, type LineField } from './visible-lines.ts';

/** Zaoblení má poloměr nejvýš asi tolik (mm); obrys je od hrany blíž. */
const REACH = 40;
/** Obrys souběžný s hranou (kosinus odchylky). */
const ALONG = 0.8;
/** Hrana se zkouší po kouscích této délky (mm papíru). */
const STEP = 0.15;

/** Jde vedle bodu (x, y) čára stejného směru do vzdálenosti `reach`? */
function covered(
  lines: readonly VisibleLine[],
  x: number,
  y: number,
  ux: number,
  uy: number,
  reach: number,
): boolean {
  return lines.some((v) => {
    const [dx, dy] = [v.bx - v.ax, v.by - v.ay];
    const l2 = dx * dx + dy * dy;
    const t = (x - v.ax) * dx + (y - v.ay) * dy;
    if (t < 0 || t > l2) return false;
    const l = Math.sqrt(l2);
    return Math.abs((x - v.ax) * dy - (y - v.ay) * dx) < reach * l && Math.abs(ux * dx + uy * dy) > ALONG * l;
  });
}

export function weakLines(
  lines: readonly VisibleLine[],
  weak: readonly Candidate[],
  f: LineField,
): VisibleLine[] {
  const byBody = new Map<number, VisibleLine[]>();
  const bodies = new Set(weak.map((c) => c.body));
  for (const v of lines) if (bodies.has(v.body)) byBody.set(v.body, [...(byBody.get(v.body) ?? []), v]);
  const out: VisibleLine[] = [];
  for (const c of weak) {
    const near = byBody.get(c.body) ?? [];
    const [dx, dy] = [c.bx - c.ax, c.by - c.ay];
    const long = Math.hypot(dx, dy);
    const reach = f.scene.projector.size(REACH, c.ad);
    const n = Math.max(1, Math.ceil(long / (STEP * f.scene.unit)));
    let from = -1;
    for (let k = 0; k <= n; k++) {
      const u = (k + 0.5) / n;
      const free = k < n && !covered(near, c.ax + dx * u, c.ay + dy * u, dx / long, dy / long, reach);
      if (free && from < 0) from = k;
      if (free || from < 0) continue;
      visibleParts(f, { ...partOf(c, from / n, k / n), body: c.body, own: true }, (v) => out.push(v));
      from = -1;
    }
  }
  return out;
}
