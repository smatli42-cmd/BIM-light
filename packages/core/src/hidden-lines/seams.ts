// Dva prvky téže barvy vedle sebe bez čáry (stěny dvou podlaží): každý má svou plochu, ale mezi nimi by při vyhlazení
// prosvítal papír. Pod společnou hranici se proto dá úzký proužek téže barvy.
import type { Vec2 } from '../geometry/index.ts';

/** Půl šířky proužku (body obrazu). */
const HALF = 0.5;

/** Proužek podél lomené čáry; null = čára bez délky. */
export function seamStrip(path: readonly Vec2[], dot: number): Vec2[] | null {
  const k = HALF * dot;
  const pts = path.filter((p, i) => {
    const q = path[i - 1];
    return !q || Math.hypot(p.x - q.x, p.y - q.y) > 1e-6;
  });
  if (pts.length < 2) return null;
  const side = (s: number) =>
    pts.map((p, i) => {
      const [a, b] = [pts[Math.max(0, i - 1)] as Vec2, pts[Math.min(pts.length - 1, i + 1)] as Vec2];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: p.x - (s * k * (b.y - a.y)) / l, y: p.y + (s * k * (b.x - a.x)) / l };
    });
  return [...side(1), ...side(-1).reverse()];
}
