// Oblouky obrysu na body pro síť (navrh-3d-tvary T2): řidší než kresba (tessellate dělí po 3°) – zaoblený
// okraj keramiky R 8 má pár dílků, hladkost dodají normály. Krok drží odchylku 0,1 mm v mezích 7,5–22,5°.
import type { Vec2 } from '../geometry/index.ts';

const SAGITTA = 0.1;
const [MIN_STEP, MAX_STEP] = [(7.5 * Math.PI) / 180, (22.5 * Math.PI) / 180];

/** Počet dílků oblouku o poloměru r a úhlu a (rad). */
export function arcSteps(r: number, a: number): number {
  const exact = 2 * Math.acos(Math.max(0, 1 - SAGITTA / Math.max(r, SAGITTA)));
  return Math.max(1, Math.ceil(Math.abs(a) / Math.min(MAX_STEP, Math.max(MIN_STEP, exact)) - 1e-6));
}

/** Uzavřený obrys s vyboulením hran (tan čtvrtiny úhlu, + = vlevo proti směru) na body; `start` = index bodu i. */
export function arcPoints(
  pts: readonly Vec2[],
  bulges: readonly number[],
): { points: Vec2[]; start: number[] } {
  const points: Vec2[] = [];
  const start: number[] = [];
  pts.forEach((p, i) => {
    start.push(points.length);
    points.push(p);
    const q = pts[(i + 1) % pts.length] as Vec2;
    const b = bulges[i] ?? 0;
    if (Math.abs(b) < 1e-9) return;
    const a = 4 * Math.atan(b);
    // Střed oblouku: ze středu tětivy kolmo o (1 − b²) / 4b délky tětivy.
    const k = (1 - b * b) / (4 * b);
    const m = { x: (p.x + q.x) / 2 - (q.y - p.y) * k, y: (p.y + q.y) / 2 + (q.x - p.x) * k };
    const n = arcSteps(Math.hypot(p.x - m.x, p.y - m.y), a);
    for (let j = 1; j < n; j++) {
      const t = (a * j) / n;
      const [dx, dy] = [p.x - m.x, p.y - m.y];
      points.push({
        x: m.x + dx * Math.cos(t) - dy * Math.sin(t),
        y: m.y + dx * Math.sin(t) + dy * Math.cos(t),
      });
    }
  });
  return { points, start };
}
