// Vnější obálka souvislé skupiny čar (fronta-nalezu-2 PK-4, volba outer v pdf_outlines): vnější cyklus grafu
// obíhá skupinu po směru hodin a projde i trčící čáry (kóta, osa) tam a zpět. Obálka = cyklus obrácený
// proti směru hodin bez těchto výběžků.
import type { Vec2 } from '../geometry/vec.ts';
import { ringArea, type RefCycle, type RefRing } from './outline-faces.ts';

/** Obrys obíhaný opačně (vyboulení úseků s opačným znaménkem). */
export function reverseRing(r: RefRing): RefRing {
  const n = r.points.length;
  return {
    points: [...r.points].reverse(),
    bulges: r.points.map((_, j) => -(r.bulges[(2 * n - 2 - j) % n] ?? 0)),
  };
}

const near = (a: Vec2, b: Vec2, tol: number) => Math.hypot(a.x - b.x, a.y - b.y) <= tol;

/** Bez výběžků tam a zpět (A → B → A po úsečkách): zbude A s úsekem, který následoval po návratu. */
export function dropSpikes(r: RefRing, tol: number): RefRing {
  const pts = [...r.points];
  const ks = [...r.bulges];
  let i = 0;
  while (pts.length > 3 && i < pts.length) {
    const n = pts.length;
    const [a, c] = [(i - 1 + n) % n, (i + 1) % n];
    if (ks[a] === 0 && ks[i] === 0 && near(pts[a] as Vec2, pts[c] as Vec2, tol)) {
      ks[a] = ks[c] as number;
      const drop = [i, c].sort((x, y) => y - x);
      for (const d of drop) {
        pts.splice(d, 1);
        ks.splice(d, 1);
      }
      i = Math.max(0, Math.min(i, a) - 1);
      continue;
    }
    i++;
  }
  return { points: pts, bulges: ks };
}

/** Obálka skupiny z jejího vnějšího cyklu (záporný obsah): proti směru hodin, bez výběžků. */
export function envelopeOf(c: RefCycle, tol: number): RefCycle {
  const ring = dropSpikes(reverseRing(c.ring), tol);
  return { ...c, ring, area: ringArea(ring) };
}
