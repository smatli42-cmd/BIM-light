// Popis ramen schodiště v řezu (K5, navrh-schodiste-2 část 5.1: „popis ramene n × h × b … v řezu podél
// sklonu“; ČSN 01 3420): text nad čarou předních hran stupňů, natočený do sklonu, u každého přímého ramene
// rovnoběžného s rovinou řezu (do hloubky pohledu). Výstupní stupeň (E7) „+ h × b“ jako v půdorysu. Písmo
// v mm papíru (základ 29), barva z funkce grafiky; zapíná je položka stair.sectionLabel.
import type { Primitive } from '../drawing/primitives.ts';
import { add, dot, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { stairFacts } from './draw-view.ts';
import { allStairs, stairGeometryOf } from './geometry.ts';
import type { StairRun } from './layout.ts';
import { readable, runLabel } from './plan-labels.ts';

const edgeMid = (e: readonly [Vec2, Vec2]) => mul(add(e[0], e[1]), 0.5);

/** Čára předních hran ramene na výkrese řezu (u, z), nebo null (rameno není v pohledu / je kolmé). */
function noseLine(r: StairRun, f: SectionFrame): [Vec2, Vec2] | null {
  if (r.winders || r.treads < 1 || Math.abs(dot(r.dir, f.right)) < 0.7) return null;
  const a = toFrame(f, edgeMid(r.edges[0] as [Vec2, Vec2]));
  const b = toFrame(f, edgeMid(r.edges[r.treads - 1] as [Vec2, Vec2]));
  const near = Math.min(a.d, b.d);
  if (near < -1 || near > f.depth + 1) return null;
  const p = { x: a.u, y: r.zStart + r.rise };
  const q = { x: b.u, y: r.zStart + r.treads * r.rise };
  return p.x <= q.x ? [p, q] : [q, p];
}

/** Popisy ramen všech schodišť v řezu (ne v pohledu – fasádě). */
export function drawStairSectionLabels(model: Model, s: Section, f: SectionFrame): Primitive[] {
  if (s.kind !== 'section') return [];
  if (!categoryState(model.display, s, 'stair').visible) return [];
  const h = model.display.paperSizes.labelText;
  return allStairs(model)
    .filter((st) => st.variant.kind === 'main' && viewShows(model, s, st.id))
    .flatMap((st) => {
      const gx = resolveGraphics(model.display, s, stairFacts(model, st));
      if (!gx.item('stair.sectionLabel')) return [];
      const g = stairGeometryOf(model, st);
      if (typeof g === 'string') return [];
      return g.layout.runs.flatMap((r): Primitive[] => {
        const line = noseLine(r, f);
        if (!line || r.risers < 1) return [];
        const [p, q] = line;
        const angle = readable(Math.atan2(q.y - p.y, q.x - p.x));
        const up = { x: -Math.sin(angle), y: Math.cos(angle) };
        const at = add(mul(add(p, q), 0.5), mul(up, h * s.scale));
        const text = runLabel(r);
        const source = { elementId: st.id, role: 'popis ramene v řezu' };
        return [{ kind: 'text', at, text, heightMm: h, angle, color: gx.effect.lineColor, source }];
      });
    });
}

/** Schodiště v řezu (ne v pohledu): zakryté hrany kreslí položka section.hiddenEdge. */
export const stairHiddenIds = (model: Model, s: Section): ReadonlySet<string> =>
  new Set(s.kind === 'section' ? Object.keys(model.stairs ?? {}) : []);
