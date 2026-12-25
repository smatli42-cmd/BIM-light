// Skutečný tvar otvoru jako uzavřená tělesa (export IFC, IfcOpeningElement): oblouk, šikmina i ozub. Jedno těleso
// na úsek mezi zlomy ostění; užší sahá 1 mm do širšího, aby mezi nimi po odečtení nezbyla blána.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import type { Wall } from '../wall/types.ts';
import { planPoint, type FillPlace } from '../window/place.ts';
import { outward } from '../window/solid-geom.ts';
import { openingReveal } from './build.ts';
import { depthSteps, ringArea, ringAt } from './ring.ts';
import { dense, same } from './solid.ts';
import { NO_INSET } from './stack.ts';

const OVER = 1;

/** Přesah ven z líce; u obloukové stěny i o vzepětí líce v šířce otvoru (čelo tělesa je rovné). */
function overOf(p: FillPlace): number {
  const { path } = p.wall;
  if (path.kind !== 'arc') return OVER;
  const at = [0, 0.5, 1].map((k) => planPoint(p, p.width * k, 0));
  const [a, m, b] = at as [Vec2, Vec2, Vec2];
  return OVER + 2 * Math.hypot(m.x - (a.x + b.x) / 2, m.y - (a.y + b.y) / 2);
}

function prism(p: FillPlace, a: readonly Vec2[], b: readonly Vec2[], va: number, vb: number): number[] {
  const pairs = dense(p, a, b);
  const at = (q: Vec2, v: number) => {
    const w = planPoint(p, q.x, v);
    return [w.x, w.y, p.bottom + q.y];
  };
  const mid = (ring: readonly Vec2[], v: number) =>
    at(
      {
        x: ring.reduce((s, q) => s + q.x, 0) / ring.length,
        y: ring.reduce((s, q) => s + q.y, 0) / ring.length,
      },
      v,
    );
  const [ca, cb] = [mid(a, va), mid(b, vb)];
  const mesh = pairs.flatMap((q, i) => {
    const n = pairs[(i + 1) % pairs.length] as (typeof pairs)[number];
    const [a0, a1, b0, b1] = [at(q.o, va), at(n.o, va), at(q.i, vb), at(n.i, vb)];
    return [...a0, ...a1, ...b1, ...a0, ...b1, ...b0, ...a1, ...a0, ...ca, ...b0, ...b1, ...cb];
  });
  return outward(mesh);
}

/** Tělesa tvarovaného otvoru (mm, z nad ±0,000); obdélník s rovným ostěním a nika = null (stačí kvádr). */
export function openingVoid3d(model: Model, o: Opening, wall: Wall): readonly number[][] | null {
  const r = openingReveal(model, o, wall);
  if (!r?.shaped) return null;
  const pr = r.profile(NO_INSET);
  const over = overOf(r.place);
  // Líce všech výškových pásů: nad ustoupeným soklem jde stěna dál ven.
  const faces = wallGeometryBands(model, wall).flatMap((b) => {
    const own = b.model.openings[o.id];
    return (own && openingReveal(b.model, own, b.wall)?.faces) ?? [];
  });
  const [near, far] = [Math.min(0, ...faces), Math.max(r.place.thickness, ...faces)];
  const parts = depthSteps(pr, near, far).map(([a, b]) => {
    const e = Math.min(1e-3, (b - a) / 4);
    return { a, b, ra: ringAt(pr, a + e), rb: ringAt(pr, b - e) };
  });
  // Úseky se stejnou světlostí jsou jedno těleso.
  const steps = parts.reduce<typeof parts>((all, s) => {
    const last = all.at(-1);
    if (!last || ![last.rb, s.ra, s.rb].every((ring) => same(ring, last.ra))) return [...all, s];
    return [...all.slice(0, -1), { ...last, b: s.b, rb: s.rb }];
  }, []);
  return steps.map((s, i) => {
    const [prev, next] = [steps[i - 1], steps[i + 1]];
    const into = (n: { ring: readonly Vec2[] } | null, own: readonly Vec2[]) =>
      n ? (ringArea(n.ring) > ringArea(own) + 1 ? OVER : 0) : over;
    const va = s.a - into(prev ? { ring: prev.rb } : null, s.ra);
    const vb = s.b + into(next ? { ring: next.ra } : null, s.rb);
    return prism(r.place, s.ra, s.rb, va, vb);
  });
}
