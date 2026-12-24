// Úklid obrysu po rozdílu ploch (RD-104): u domu natočeného o obecný úhel zbydou po výpočtu třísky a ostny
// o šířce setin mm (stěna pod stropem, deska u stěny, štít), které se ve 3D kreslily jako čáry navíc.
import type { Vec2 } from '../geometry/index.ts';

/** Užší zbytek (mm) je chyba výpočtu, ne kus stavby. */
const THIN = 0.1;

const len = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.y - a.y);

/** Střední šířka obrysu: dvojnásobek plochy na obvod. */
function width(r: readonly Vec2[]): number {
  const o = r[0] as Vec2;
  let [area, around] = [0, 0];
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    area += (p.x - o.x) * (q.y - o.y) - (q.x - o.x) * (p.y - o.y);
    around += len(p, q);
  });
  return around ? Math.abs(area) / around : 0;
}

/** Bod, ze kterého se obrys vrací po téže čáře (osten bez šířky). */
function isSpike(a: Vec2, b: Vec2, c: Vec2): boolean {
  const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
  return dot < 0 && Math.abs(cross) / Math.max(len(a, b), len(b, c)) < THIN;
}

/** Obrys bez ostnů; null = celý obrys je tříska. Čistý obrys vrací beze změny. */
export function cleanRing(r: readonly Vec2[]): readonly Vec2[] | null {
  if (r.length < 3 || width(r) < THIN) return null;
  // Dvojité body (na zlomek mm stejné) by osten schovaly.
  const pts = r.filter((p, i) => len(p, r.at(i - 1) as Vec2) > THIN / 2);
  const at = (i: number) => pts[(i + pts.length) % pts.length] as Vec2;
  let changed = false;
  for (let i = 0; i < pts.length && pts.length > 3; i++)
    if (isSpike(at(i - 1), at(i), at(i + 1))) {
      pts.splice(i, 1);
      changed = true;
      i = Math.max(-1, i - 2);
    }
  return changed ? pts : r;
}
