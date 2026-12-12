// Těleso otvoru střešního okna (návrh střešních oken 3.2): vrstvy nad spodním lícem rámu (krytina, latě)
// prořízne kolmý hranol velikosti stavebního otvoru; vrstvy pod ním (krokve, izolace, SDK) těleso ostění
// z hran stavebního otvoru ve spodním líci rámu – horní rovina vodorovně / svisle / kolmo, dolní totéž
// (výchozí nahoře vodorovně, dole svisle; boky kolmo k rovině). Roviny jako řezy (normála ven z otvoru)
// pro roof/holes.ts cutByPlanes; obrysy v libovolném odsazení w pro kresbu a výměny. Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { dot3, solve, type Plane3 } from '../roof/plane3.ts';
import type { Cut } from '../roof/holes.ts';
import type { RoofOpeningPlace, SlabOpening } from '../slab-opening/types.ts';
import type { RoofRevealPlane } from '../window/types.ts';
import { roofPoint, roofWindowFrame, roofWindowType, type RoofWindowFrame } from './frame.ts';
import { DEFAULT_LINING, LINING_GAP } from './lining-default.ts';

export interface RoofOpeningBody {
  readonly frame: RoofWindowFrame;
  readonly place: RoofOpeningPlace;
  /** Roviny hranolu (nad spodním lícem rámu) a ostění (pod ním): dolní, pravá, horní, levá. */
  readonly prism: readonly Cut[];
  readonly reveal: readonly Cut[];
  /**
   * Vnitřní líce vnitřního obložení (lining.ts): roviny ostění posunuté o spáru k rámu. Ostění (`reveal`)
   * je pak o tloušťku obložení dál – skladba střechy končí na vnějším líci obložení (Rozhodl Code 49).
   */
  readonly liningFaces: readonly Cut[];
}

const neg = (a: Vec3): Vec3 => ({ x: -a.x, y: -a.y, z: -a.z });
const cutAt = (n: Vec3, p: Vec3): Cut => ({ n, c: dot3(n, p) });
const UP: Vec3 = { x: 0, y: 0, z: 1 };

/** Normála (ven z otvoru) dolní / horní roviny ostění podle tvaru. */
function revealNormal(f: RoofWindowFrame, kind: RoofRevealPlane, top: boolean): Vec3 {
  const h = { x: f.edge.n.x, y: f.edge.n.y, z: 0 };
  const n = kind === 'horizontal' ? UP : kind === 'vertical' ? h : f.v;
  return top ? n : neg(n);
}

/** Těleso otvoru kolmo ke střeše (null = otvor není kolmý nebo hostitel chybí). */
export function roofOpeningBody(model: Model, o: SlabOpening): RoofOpeningBody | null {
  const f = roofWindowFrame(model, o);
  const p = o.roofPlace;
  if (!f || !p) return null;
  const spec = roofWindowType(model, o)?.roof;
  const [s0, s1, t0, t1] = [p.s - p.width / 2, p.s + p.width / 2, p.t, p.t + p.height];
  const lo = roofPoint(f, s0, t0, f.w0);
  const hi = roofPoint(f, s1, t1, f.w0);
  const sides = [cutAt(f.u, hi), cutAt(neg(f.u), lo)];
  const prism = [cutAt(neg(f.v), lo), sides[0] as Cut, cutAt(f.v, hi), sides[1] as Cut];
  const top = revealNormal(f, spec?.reveal.top ?? 'horizontal', true);
  const bottom = revealNormal(f, spec?.reveal.bottom ?? 'vertical', false);
  const plain = [cutAt(bottom, lo), sides[0] as Cut, cutAt(top, hi), sides[1] as Cut];
  const t = o.fill ? (spec?.lining ?? DEFAULT_LINING).thickness : 0;
  const liningFaces = plain.map((k) => ({ n: k.n, c: k.c - f.joint }));
  const reveal = t > 0 ? liningFaces.map((k) => ({ n: k.n, c: k.c + t + LINING_GAP })) : plain;
  return { frame: f, place: p, prism, reveal, liningFaces };
}

/** Řezy pro vrstvu mezi odsazeními wa < wb: nad spodním lícem rámu hranol, pod ním ostění. */
export const layerCuts = (b: RoofOpeningBody, wb: number): readonly Cut[] =>
  wb > b.frame.w0 + 1 ? b.prism : b.reveal;

const planeOfCut = (k: Cut): Plane3 => ({ n: { x: k.n.x, y: k.n.y, z: k.n.z ?? 0 }, k: k.c });

/** Obrys otvoru v rovině odsazení w (3D, proti směru hodin shora); null = roviny se neprotnou. */
export function bodyRim(b: RoofOpeningBody, w: number): Vec3[] | null {
  const f = b.frame;
  const face: Plane3 = { n: f.n, k: dot3(f.n, roofPoint(f, 0, 0, w)) };
  const cuts = w > f.w0 + 1 ? b.prism : b.reveal;
  const out: Vec3[] = [];
  for (let i = 0; i < 4; i++) {
    const x = solve(face, planeOfCut(cuts[(i + 3) % 4] as Cut), planeOfCut(cuts[i] as Cut));
    if (!x) return null;
    out.push(x);
  }
  return out;
}

/** Půdorysný obrys otvoru v úrovni nosné vrstvy (krokve) – výměny a přerušení čar (obal obou líců). */
export function coreOutline(b: RoofOpeningBody): Vec2[] {
  const ws = [0, Math.min(b.frame.coreTop, b.frame.w0)];
  const ring = ws.flatMap((w) => bodyRim(b, w) ?? []);
  return hull2(ring.map((q) => ({ x: q.x, y: q.y })));
}

/** Konvexní obal bodů v půdorysu (proti směru hodin). */
function hull2(pts: readonly Vec2[]): Vec2[] {
  const ps = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (ps.length < 3) return ps;
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Vec2[]) => {
    const h: Vec2[] = [];
    for (const p of list) {
      while (h.length >= 2 && cross(h[h.length - 2] as Vec2, h[h.length - 1] as Vec2, p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(ps), ...half([...ps].reverse())];
}
