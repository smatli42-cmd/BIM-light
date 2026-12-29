// Objem dílu složeného z konvexních kusů (díly schodiště): kde se kusy překrývají (lom desky u podesty), počítá se
// materiál jednou. Od každého kusu se odečte, co už zabraly kusy před ním.
import { capPolygon, clipPoly, convexVolume, cross3, dot3, len3, mul3, sub3 } from '../beam/vec3.ts';
import type { Vec3 } from '../covering/frame.ts';

type Faces = readonly (readonly Vec3[])[];
/** Dotyk plochami a zaokrouhlení nejsou překryv (mm). */
const TOUCH = 0.01;

/** Část konvexního tělesa, kde `fn` ≥ 0 (nezáporná strana roviny s normálou `n`). */
function half(faces: Faces, n: Vec3, fn: (p: Vec3) => number): Vec3[][] {
  const cut = faces.map((f) => clipPoly(f, fn)).filter((f) => f.length > 2);
  const rim = cut.flat().filter((p) => Math.abs(fn(p)) < 1e-6);
  const cap = rim.length > 2 ? capPolygon(rim, n) : [];
  // Stěnu, která v rovině řezu už leží, nahradí nová – jinak by se počítala dvakrát.
  const sides = cut.filter((f) => f.some((p) => Math.abs(fn(p)) >= 1e-6));
  return cap.length > 2 ? [...sides, cap] : sides;
}

/** Roviny stěn tělesa s normálou ven (podle těžiště, na pořadí bodů nezáleží). */
function planes(faces: Faces) {
  const pts = faces.flat();
  const mid = mul3(
    pts.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y, z: a.z + p.z }), { x: 0, y: 0, z: 0 }),
    1 / pts.length,
  );
  return faces.flatMap((f) => {
    const o = f[0] as Vec3;
    const n = f.reduce<Vec3>(
      (a, p, i) => {
        const c = cross3(sub3(p, o), sub3(f[(i + 1) % f.length] as Vec3, o));
        return { x: a.x + c.x, y: a.y + c.y, z: a.z + c.z };
      },
      { x: 0, y: 0, z: 0 },
    );
    const l = len3(n);
    if (l < 1e-6) return [];
    const out = mul3(n, dot3(sub3(o, mid), n) < 0 ? -1 / l : 1 / l);
    return [{ n: out, d: dot3(out, o) }];
  });
}

/** Kus `a` bez kusu `b`: části za jednotlivými rovinami `b`. */
function minus(a: Faces, b: ReturnType<typeof planes>): Faces[] {
  const pts = a.flat();
  if (b.some((q) => pts.every((p) => dot3(q.n, p) - q.d > -TOUCH))) return [a];
  const out: Faces[] = [];
  let rest: Faces = a;
  for (const { n, d } of b) {
    const outside = half(rest, n, (p) => dot3(n, p) - d);
    if (convexVolume(outside) > 1) out.push(outside);
    rest = half(rest, n, (p) => d - dot3(n, p));
    if (convexVolume(rest) <= 1) return [a];
  }
  return out;
}

/** Objem (mm³) sjednocení konvexních těles. */
export function unionVolume(solids: readonly Faces[]): number {
  const before: ReturnType<typeof planes>[] = [];
  let sum = 0;
  for (const s of solids) {
    // Plochý kus (podesta nulové hloubky) nic neváží a jako těleso k odečtení nemá vnitřek.
    if (convexVolume(s) <= 1) continue;
    let left: Faces[] = [s];
    for (const b of before) left = left.flatMap((x) => minus(x, b));
    sum += left.reduce((v, x) => v + convexVolume(x), 0);
    before.push(planes(s));
  }
  return sum;
}
