// Povrchové šrafy materiálů ve 3D (navrh-povrchove-srafy 5, etapa P4): plochy těles 3D okna (už oříznutá
// kvádrem a řezem) převede na rovinné plochy a jádro (`patternLines3d`) na nich spočítá čáry vzoru – prkna,
// cihly, tašky ve skutečných mm, 2 mm před lícem. Kreslí se jako spáry obkladů (jedna síť úseček na prvek
// a materiál, režimy Materiály, Bílý model, Skryté hrany). Viditelnost a čára z funkce grafiky (položka
// „Povrchová šrafa“ druhu prvku), volba 3D pohledu ji vypne / zapne.
import { elementPatterns3d, patternLines3d, type Face3, type Model, type View3d } from '@bim-light/core';
import type { JointLines } from './joint-lines.ts';
import type { Solid } from './solids.ts';

type P3 = { x: number; y: number; z: number };

/** Trojúhelníky obecného tělesa (střecha, trám) jako plochy. */
function meshFaces(mesh: readonly number[]): Face3[] {
  const out: Face3[] = [];
  const at = (i: number): P3 => ({
    x: mesh[i] as number,
    y: mesh[i + 1] as number,
    z: mesh[i + 2] as number,
  });
  for (let i = 0; i + 8 < mesh.length; i += 9) out.push({ outer: [at(i), at(i + 3), at(i + 6)] });
  return out;
}

const area = (r: readonly (readonly number[])[]) =>
  r.reduce((s, p, i) => {
    const q = r[(i + 1) % r.length] as readonly number[];
    return s + (p[0] as number) * (q[1] as number) - (q[0] as number) * (p[1] as number);
  }, 0);

/** Pásy vrstvy (vytažené mnohoúhelníky): boční obdélníky po hranách a horní plocha. */
function slabFaces(s: Solid): Face3[] {
  const out: Face3[] = [];
  for (const { z0, z1, shape } of s.slabs)
    for (const polygon of shape) {
      polygon.forEach((ring, k) => {
        // Obrys proti směru hodin, díry po směru: boční plocha [a dole, b dole, b nahoře, a nahoře] míří ven.
        const pts = ring.length > 1 && ring[0]?.[0] === ring.at(-1)?.[0] && ring[0]?.[1] === ring.at(-1)?.[1];
        const r = pts ? ring.slice(0, -1) : ring;
        const ccw = area(r) > 0;
        const loop = (k === 0) === ccw ? r : [...r].reverse();
        loop.forEach((a, i) => {
          const b = loop[(i + 1) % loop.length] as readonly number[];
          const [ax, ay, bx, by] = [a[0] as number, a[1] as number, b[0] as number, b[1] as number];
          out.push({ outer: [p(ax, ay, z0), p(bx, by, z0), p(bx, by, z1), p(ax, ay, z1)] });
        });
      });
      const [outer, ...holes] = polygon.map((ring) => ring.map((q) => p(q[0] as number, q[1] as number, z1)));
      if (outer) out.push({ outer: area(polygon[0] ?? []) > 0 ? outer : [...outer].reverse(), holes });
    }
  return out;
}

const p = (x: number, y: number, z: number): P3 => ({ x, y, z });

/** Čáry povrchových šraf těles 3D okna: jedna síť na prvek a materiál. */
export function surfacePatternLines(model: Model, view: View3d, solids: readonly Solid[]): JointLines[] {
  const byKey = new Map<string, { elementId: string; materialId: string | null; solids: Solid[] }>();
  for (const s of solids) {
    const key = `${s.elementId}|${s.materialId ?? ''}`;
    const g = byKey.get(key) ?? { elementId: s.elementId, materialId: s.materialId, solids: [] };
    g.solids.push(s);
    byKey.set(key, g);
  }
  return [...byKey.entries()].flatMap(([key, g]): JointLines[] => {
    // Nejdřív levná otázka „má prvek a materiál vzor?“, plochy těles až potom (kontrola P1–P4: výkon).
    const style = elementPatterns3d(model, view, g.elementId, g.materialId);
    if (!style) return [];
    const faces = g.solids.flatMap((s) => (s.mesh ? meshFaces(s.mesh) : slabFaces(s)));
    return patternLines3d(faces, style).map(({ stroke, positions }, i) => ({
      id: `pattern:${key}${i ? `:${i}` : ''}`,
      roomId: g.elementId,
      color: stroke.color,
      pen: stroke.pen,
      count: positions.length / 6,
      positions,
    }));
  });
}
