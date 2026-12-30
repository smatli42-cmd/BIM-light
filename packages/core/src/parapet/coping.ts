// Tvar oplechování koruny stěny (STAV-plocha-strecha P2, akceptační list 3–4): deska plechu nad korunou
// s přesahy za líce a spádem do střechy, na obou koncích okapní nos. Tři hranoly (deska, dva nosy) se
// společnou spodní plochou z(p) = vršek stěny + vzdálenost od vnitřního líce × tan(spád); řez, půdorys,
// 3D i IFC berou tytéž hranoly. Jen přímá stěna s rovným vrškem (Rozhodl Code P2-4).
import { add, dot, intersect, leftNormal, mul, norm, sub, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallParapetEdges } from './find.ts';
import { COPING_DRIP, COPING_SHEET } from './types.ts';

/** Hranol plechu: půdorys (proti směru hodin) a výšky spodku / vršku nad plochou z(p) (mm). */
export interface CopingPrism {
  readonly quad: readonly Vec2[];
  readonly from: number;
  readonly to: number;
}

export interface CopingShape {
  readonly wallId: Id;
  readonly materialId: Id;
  /** Deska plechu (první) a okapní nosy. */
  readonly prisms: readonly CopingPrism[];
  /** Spodní plocha desky plechu nad ±0,000 v bodě půdorysu (mm). */
  readonly z: (p: Vec2) => number;
  /** Vršek stěny pod oplechováním a výška vnější a vnitřní hrany plechu (mm nad ±0,000). */
  readonly wallTop: number;
  readonly outerTop: number;
  readonly innerTop: number;
  /** Délka po vnitřním líci stěny (mm) – pro výkaz klempířských prvků. */
  readonly length: number;
}

const line = (p: Vec2, d: Vec2) => ({ kind: 'line' as const, p, d });

/** Průsečík přímky (p, d) s čelem mezi body a, b (u nulového čela kolmice). */
function onCap(p: Vec2, d: Vec2, a: Vec2, b: Vec2): Vec2 {
  const cap = sub(b, a);
  const dir = Math.hypot(cap.x, cap.y) < 1e-6 ? leftNormal(d) : norm(cap);
  return intersect(line(p, d), line(a, dir))[0] ?? a;
}

/** Který líc je vnitřní (ke střeše): strana navázané střechy, jinak strana tloušťky (Rozhodl Code P2-4). */
function innerFace(model: Model, wall: Wall): 'ref' | 'opp' {
  const side = wallParapetEdges(model, wall.id)[0]?.side;
  if (!side) return 'opp';
  const f = wallSection(model, wall).faces;
  return side * f.ref > side * f.opp ? 'ref' : 'opp';
}

function quadCcw(q: Vec2[]): Vec2[] {
  const a = q.reduce((s, p, i) => {
    const n = q[(i + 1) % q.length] as Vec2;
    return s + p.x * n.y - n.x * p.y;
  }, 0);
  return a >= 0 ? q : [...q].reverse();
}

/** Oplechování stěny; null = stěna ho nemá nebo ho neumí (oblouk, obrys, vršek pod střechou). */
export function copingShape(model: Model, wall: Wall): CopingShape | null {
  const c = wall.coping;
  if (!c || wall.path.kind !== 'line' || wall.outline || wall.taper || wall.roofAttach) return null;
  const g = wallGeometry(model, wall);
  const which = innerFace(model, wall);
  const inner: Path = g.faces[which];
  const outer: Path = g.faces[which === 'ref' ? 'opp' : 'ref'];
  const d = norm(sub(inner.end, inner.start));
  const ln = leftNormal(d);
  const thick = dot(sub(outer.start, inner.start), ln);
  if (Math.abs(thick) < 1) return null;
  const out = mul(ln, Math.sign(thick));
  const oLine = add(outer.start, mul(out, c.outside));
  const iLine = sub(inner.start, mul(out, c.inside));
  const corner = (p: Vec2, end: 'start' | 'end') => onCap(p, d, inner[end], outer[end]);
  const [os, oe, is, ie] = [
    corner(oLine, 'start'),
    corner(oLine, 'end'),
    corner(iLine, 'start'),
    corner(iLine, 'end'),
  ];
  const top = wallHeight(model, wall).top;
  const tan = Math.tan((c.slope * Math.PI) / 180);
  const z = (p: Vec2) => top + dot(sub(p, inner.start), out) * tan;
  const t = mul(out, COPING_SHEET);
  const prisms: CopingPrism[] = [
    { quad: quadCcw([os, oe, ie, is]), from: 0, to: COPING_SHEET },
    { quad: quadCcw([os, oe, sub(oe, t), sub(os, t)]), from: -COPING_DRIP, to: 0 },
    { quad: quadCcw([is, ie, add(ie, t), add(is, t)]), from: -COPING_DRIP, to: 0 },
  ];
  const r = (v: number) => Math.round(v * 10) / 10;
  return {
    wallId: wall.id,
    materialId: c.materialId,
    prisms,
    z,
    wallTop: top,
    outerTop: r(z(os) + COPING_SHEET),
    innerTop: r(z(is) + COPING_SHEET),
    length: Math.hypot(inner.end.x - inner.start.x, inner.end.y - inner.start.y),
  };
}

/** Síť oplechování pro 3D: trojúhelníky a hrany [x, y, z, …] (mm), normály ven. */
export function copingMesh(s: CopingShape): { mesh: number[]; edges: number[] } {
  const mesh: number[] = [];
  const edges: number[] = [];
  for (const pr of s.prisms) {
    const b = pr.quad.map((p) => [p.x, p.y, s.z(p) + pr.from] as const);
    const t = pr.quad.map((p) => [p.x, p.y, s.z(p) + pr.to] as const);
    const n = pr.quad.length;
    for (let i = 1; i + 1 < n; i++) {
      mesh.push(...(t[0] ?? []), ...(t[i] ?? []), ...(t[i + 1] ?? []));
      mesh.push(...(b[0] ?? []), ...(b[i + 1] ?? []), ...(b[i] ?? []));
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [b0, b1, t0, t1] = [b[i] ?? [], b[j] ?? [], t[i] ?? [], t[j] ?? []];
      mesh.push(...b0, ...b1, ...t1, ...b0, ...t1, ...t0);
      edges.push(...b0, ...b1, ...t0, ...t1, ...b0, ...t0);
    }
  }
  return { mesh, edges };
}
