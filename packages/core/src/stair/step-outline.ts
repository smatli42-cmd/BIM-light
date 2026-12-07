// Vlastní obrys stupně (atyp, etapa K3; navrh-schodiste-ai-2 část 3 `stair.setStep`, ukázka U4): rozšíření
// a zaoblení obrysu z kostry (nástupní stupeň „do místnosti“), obrys, který jde se stupněm (bez zámku), a kontrola
// tvaru. Tvar z 2D kresby převádí step-shape.ts. Kostra obrys jen nasadí místo spočítaného (skeleton.ts).
import { add, angleOf, cross, dist, dot, mid, mul, norm, rotate, sub, type Vec2 } from '../geometry/index.ts';

/** Plocha se znaménkem (kladná = proti směru hodin). */
export function polygonArea(p: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [u, v] = [p[i] as Vec2, p[(i + 1) % p.length] as Vec2];
    a += u.x * v.y - v.x * u.y;
  }
  return a / 2;
}

/** Obrys proti směru hodin bez opakovaných bodů. */
export function ccwOutline(p: readonly Vec2[]): Vec2[] {
  const out = p
    .filter((q, i) => dist(q, p[(i + 1) % p.length] as Vec2) > 0.01)
    .map((q) => ({ x: q.x, y: q.y }));
  return polygonArea(out) < 0 ? out.reverse() : out;
}

const crosses = (a: Vec2, b: Vec2, c: Vec2, d: Vec2) => {
  const s = (p: Vec2, q: Vec2, r: Vec2) => cross(sub(q, p), sub(r, p));
  return s(a, b, c) * s(a, b, d) < -1e-6 && s(c, d, a) * s(c, d, b) < -1e-6;
};

/** Chyba tvaru obrysu stupně (nejméně 3 body, plocha, bez křížení hran), nebo null. */
export function outlineError(p: readonly Vec2[]): string | null {
  if (p.length < 3) return 'obrys stupně potřebuje aspoň 3 body';
  const n = p.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (crosses(p[i] as Vec2, p[(i + 1) % n] as Vec2, p[j] as Vec2, p[(j + 1) % n] as Vec2))
        return 'hrany obrysu stupně se kříží';
    }
  if (Math.abs(polygonArea(p)) < 10_000)
    return 'obrys stupně má skoro nulovou plochu (méně než 100 × 100 mm)';
  return null;
}

/** Směr výstupu kolmo k přední hraně [levý, pravý] (levý bod je vlevo ve směru výstupu). */
export function frontDir(front: readonly [Vec2, Vec2]): Vec2 {
  const e = sub(front[0], front[1]);
  return norm({ x: e.y, y: -e.x });
}

/** Obrys bez zámku jde se stupněm: tuhé přenesení z hrany `anchor` na dnešní přední hranu `front`. */
export function followStep(
  outline: readonly Vec2[],
  anchor: readonly [Vec2, Vec2],
  front: readonly [Vec2, Vec2],
): Vec2[] {
  const a = angleOf(sub(front[0], front[1])) - angleOf(sub(anchor[0], anchor[1]));
  const [from, to] = [mid(anchor[0], anchor[1]), mid(front[0], front[1])];
  return outline.map((p) => add(rotate(p, from, a), sub(to, from)));
}

/** Rozšíření obrysu stupně (mm): vlevo a vpravo ve směru výstupu, dopředu proti výstupu. */
export interface StepExtend {
  readonly left?: number;
  readonly right?: number;
  readonly front?: number;
}

/**
 * Obrys z kostry posunutý do stran a dopředu (body na levém / pravém / předním okraji obrysu) a se zaoblenými
 * předními rohy o poloměru `round` (Archicad *Nástupní stupeň*, Revit vlastní tvar stupně).
 */
export function extendOutline(
  base: readonly Vec2[],
  front: readonly [Vec2, Vec2],
  e: StepExtend,
  round = 0,
): Vec2[] {
  const d = frontDir(front);
  const n = { x: -d.y, y: d.x };
  const o = front[1];
  const uv = base.map((p) => ({ u: dot(sub(p, o), d), v: dot(sub(p, o), n) }));
  const [umin, vmin, vmax] = [
    Math.min(...uv.map((q) => q.u)),
    Math.min(...uv.map((q) => q.v)),
    Math.max(...uv.map((q) => q.v)),
  ];
  const moved = uv.map(({ u, v }) => {
    const du = u <= umin + 1 ? -(e.front ?? 0) : 0;
    const dv = v >= vmax - 1 ? (e.left ?? 0) : v <= vmin + 1 ? -(e.right ?? 0) : 0;
    return add(o, add(mul(d, u + du), mul(n, v + dv)));
  });
  if (!(round > 0)) return ccwOutline(moved);
  const atFront = moved.map((p) => dot(sub(p, o), d) <= umin - (e.front ?? 0) + 1);
  return ccwOutline(fillet(moved, atFront, round));
}

/** Zaoblí vybrané (vypuklé) rohy poloměrem r; tečné body nejvýš do půli hrany k dalšímu zaoblenému rohu. */
function fillet(p: readonly Vec2[], pick: readonly boolean[], r: number): Vec2[] {
  const n = p.length;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const [a, c, b] = [p[(i + n - 1) % n] as Vec2, p[i] as Vec2, p[(i + 1) % n] as Vec2];
    if (!pick[i]) {
      out.push(c);
      continue;
    }
    const [u, w] = [norm(sub(a, c)), norm(sub(b, c))];
    const theta = Math.acos(Math.max(-1, Math.min(1, dot(u, w))));
    if (theta < 1e-3 || theta > Math.PI - 1e-3) {
      out.push(c);
      continue;
    }
    const share = (k: number) => (pick[(k + n) % n] ? 0.5 : 1);
    const maxT = Math.min(dist(a, c) * share(i - 1), dist(b, c) * share(i + 1));
    const t = Math.min(r / Math.tan(theta / 2), maxT);
    const rr = t * Math.tan(theta / 2);
    const [t1, t2] = [add(c, mul(u, t)), add(c, mul(w, t))];
    const center = add(c, mul(norm(add(u, w)), rr / Math.sin(theta / 2)));
    const [a1, a2] = [angleOf(sub(t1, center)), angleOf(sub(t2, center))];
    let sweep = a2 - a1;
    while (sweep > Math.PI) sweep -= 2 * Math.PI;
    while (sweep < -Math.PI) sweep += 2 * Math.PI;
    const k = Math.max(2, Math.ceil(Math.abs(sweep) / (Math.PI / 16)));
    for (let j = 0; j <= k; j++) out.push(rotate(t1, center, (sweep * j) / k));
  }
  return out;
}
