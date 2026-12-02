// 3D tělesa zábradlí (katalog-schodiste 34): každý prut je konvexní hranol podél osy (madlo a lanko
// s průřezem kolmo k ose, sloupek a prut svisle natočené podle trasy), deska skla / plechu = čtyřúhelník
// protažený o tloušťku. Kulatý průřez jako osmiúhelník. Stejný tvar jako tělesa schodiště (řez, 3D, IFC).
import type { Vec3 } from '../covering/frame.ts';
import type { StairSolid } from '../stair/solids.ts';
import type { RailBar, RailingParts, RailPanel } from './parts.ts';

const sub3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const mul3 = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const cross3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const unit3 = (a: Vec3): Vec3 => {
  const l = Math.hypot(a.x, a.y, a.z);
  return l > 0 ? mul3(a, 1 / l) : { x: 0, y: 0, z: 0 };
};

/** Hranol: dno a víko (stejné pořadí vrcholů), stěny s normálou ven podle těžiště. */
function prism(a: Vec3[], b: Vec3[]): Vec3[][] {
  const faces = [
    [...a].reverse(),
    b,
    ...a.map((p, i) => [p, a[(i + 1) % a.length] as Vec3, b[(i + 1) % a.length] as Vec3, b[i] as Vec3]),
  ];
  const all = faces.flat();
  const c = mul3(all.reduce(add3, { x: 0, y: 0, z: 0 }), 1 / all.length);
  return faces.map((f) => {
    const n = cross3(sub3(f[1] as Vec3, f[0] as Vec3), sub3(f[2] as Vec3, f[0] as Vec3));
    const m = sub3(f[0] as Vec3, c);
    return n.x * m.x + n.y * m.y + n.z * m.z < 0 ? [...f].reverse() : f;
  });
}

/** Průřez kolem bodu: osy u (šířka) a v (výška), obdélník nebo osmiúhelník. */
function ring(p: Vec3, u: Vec3, v: Vec3, w: number, d: number, round: boolean): Vec3[] {
  const k = round ? 8 : 4;
  return Array.from({ length: k }, (_, i) => {
    const t = round ? (i / k) * 2 * Math.PI : (i / k) * 2 * Math.PI + Math.PI / 4;
    const cu = round ? Math.cos(t) * (w / 2) : Math.sign(Math.cos(t)) * (w / 2);
    const cv = round ? Math.sin(t) * (d / 2) : Math.sign(Math.sin(t)) * (d / 2);
    return add3(add3(p, mul3(u, cu)), mul3(v, cv));
  });
}

function barSolid(b: RailBar): Vec3[][] | null {
  const axis = sub3(b.b, b.a);
  const L = Math.hypot(axis.x, axis.y, axis.z);
  if (L < 1) return null;
  const vertical = Math.hypot(axis.x, axis.y) < 1e-6 * L;
  const t = unit3({ x: b.t.x, y: b.t.y, z: 0 });
  // Svislý prut: u = směr trasy, v = kolmo; jinak u = vodorovně kolmo k ose, v = „nahoru“ průřezu.
  const side = vertical ? (t.x || t.y ? t : { x: 1, y: 0, z: 0 }) : unit3({ x: -axis.y, y: axis.x, z: 0 });
  const upv = vertical ? { x: -side.y, y: side.x, z: 0 } : unit3(cross3(axis, side));
  const top = ring(b.b, side, upv, b.w, b.d, b.round);
  // Svislý sloupek / prut pod šikmým madlem: vršek seříznutý rovnoběžně s madlem.
  const k = vertical ? (b.slope ?? 0) : 0;
  const cut = k
    ? top.map((q) => ({ ...q, z: q.z + k * ((q.x - b.b.x) * side.x + (q.y - b.b.y) * side.y) }))
    : top;
  return prism(ring(b.a, side, upv, b.w, b.d, b.round), cut);
}

function panelSolid(p: RailPanel): Vec3[][] | null {
  const [a, b] = p.quad;
  const n = unit3({ x: -(b.y - a.y), y: b.x - a.x, z: 0 });
  if (!n.x && !n.y) return null;
  const off = (q: Vec3, k: number) => add3(q, mul3(n, (k * p.t) / 2));
  return prism(
    p.quad.map((q) => off(q, -1)),
    p.quad.map((q) => off(q, 1)),
  );
}

export interface RailingSolid extends StairSolid {
  readonly materialId: string | null;
}

/** Tělesa dílů zábradlí (klíč dílu rail:1, post:3, bar:12, cable:4, panel:2). */
export function railingSolids(parts: RailingParts): RailingSolid[] {
  const count = new Map<string, number>();
  const key = (k: string) => {
    const n = (count.get(k) ?? 0) + 1;
    count.set(k, n);
    return `${k}:${n}`;
  };
  const out: RailingSolid[] = [];
  for (const b of parts.bars) {
    const faces = barSolid(b);
    if (faces) out.push({ faces, key: key(b.kind), materialId: b.materialId });
  }
  for (const p of parts.panels) {
    const faces = panelSolid(p);
    if (faces) out.push({ faces, key: key(p.kind), materialId: p.materialId });
  }
  return out;
}
