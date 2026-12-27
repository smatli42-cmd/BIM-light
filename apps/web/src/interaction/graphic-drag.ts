// Tah grafiky po ploše dílce (atyp A6, služba PlaneDrag): živě příkazem cabinet.updateGraphic s přichycením ke středu,
// hranám a sousedům, celý tah je jeden krok Zpět. Řídicí kóta zůstane u hrany, od které byla.
import {
  atParams,
  boardFace,
  FITTING_PREFIX,
  graphicCentre,
  graphicProblem,
  graphicsOf,
  graphicSpace,
  placeGraphic,
  type Id,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import type { ItemDragOpts } from './item-drag.ts';
import type { PlaneDragHost } from './plane-drag.ts';

const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;
const seen = (a: Vec2) => Math.hypot(a.x, a.y) > 0.5;

/** Hostitel tahu grafiky `pick` (fit:…); null = není to grafika nebo ji pohled vidí z hrany. */
export function graphicDragHost(s: Session, id: Id, pick: string, o: ItemDragOpts): PlaneDragHost | null {
  const base = s.model;
  const c = base.cabinets[id];
  const hit = c && graphicsOf(c).find((x) => FITTING_PREFIX + x.f.id === pick);
  if (!c || !hit) return null;
  const { f, b } = hit;
  const face = boardFace(b, f.side);
  const space = graphicSpace(base, c, b, f.side);
  const at = (p: Vec2) => o.plane(space(p));
  const from = graphicCentre(face, f.graphic);
  const zero = at(from);
  const dir = (p: Vec2) => ({ x: at(p).x - zero.x, y: at(p).y - zero.y });
  const [u, v] = [dir({ x: from.x + 1, y: from.y }), dir({ x: from.x, y: from.y + 1 })];
  if (!seen(u) || !seen(v)) return null;
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  return {
    begin: () => void (mark = s.editor.mark()),
    rollback: () => void (mark && s.editor.rollback(mark)),
    cancel: () => s.changed(),
    apply(d, free) {
      const p = { x: from.x + dot(d, u), y: from.y + dot(d, v) };
      const r = placeGraphic(base, c, b, f, p, { tol: free ? 0 : o.tol });
      // Alt pustí grafiku mimo osy i hrany, přes kraj desky ale nejde.
      if (graphicProblem(base, b, f.side, { ...f.graphic, at: r.at })) return null;
      s.run('cabinet.updateGraphic', { cabinetId: id, graphicId: f.id, ...atParams(r.at) });
      const line = (g: (typeof r.guides)[number]) =>
        g.axis === 'u'
          ? ([at({ x: g.at, y: 0 }), at({ x: g.at, y: face.h })] as const)
          : ([at({ x: 0, y: g.at }), at({ x: face.w, y: g.at })] as const);
      return { at: at(r.centre), label: r.label, guides: r.guides.map(line) };
    },
    commit: () => {
      if (mark) s.editor.squash(mark, 'Posunout grafiku');
      o.moved();
    },
    click: o.click,
  };
}
