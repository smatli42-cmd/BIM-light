// Tah háčků, věšákové lišty a zrcadla na líci obkladové desky (E4b, za přepínačem e4abc) přes společnou
// službu tahu (standard-rucni-kresleni RK2): přichycení se značkou a vodítky, číslo odstupů u kurzoru,
// Alt = volně, Esc zruší, celý tah = jeden krok Zpět. Výpočet v jádře (cabinet/face-drag.ts).
import { faceDrag, faceTargetAt, viewMap, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { flag } from '../../flags.ts';
import type { PlaneDragHost } from '../../interaction/plane-drag.ts';
import type { Session } from '../../session/session.ts';

const add = (a: Vec2, b: Vec2) => ({ x: a.x + b.x, y: a.y + b.y });

export function faceDragHost(
  s: Session,
  id: string,
  v: Viewport,
  q: Vec2,
  click: () => void,
): PlaneDragHost | null {
  const c = s.model.cabinets?.[id];
  if (!c || !flag('e4abc')) return null;
  const map = viewMap(s.model, c, 'front');
  const w0 = v.toWorld(q);
  const t = faceTargetAt(c, map.from(w0), 3 / v.s);
  if (!t) return null;
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  return {
    begin: () => void (mark = s.editor.mark()),
    rollback: () => void (mark && s.editor.rollback(mark)),
    cancel: () => s.changed(),
    commit: () => {
      if (mark) s.editor.squash(mark, t.kind === 'fitting' ? 'Posunout kování' : 'Posunout zrcadlo');
      s.changed();
    },
    click,
    apply(d, free) {
      const cc = s.model.cabinets?.[id];
      if (!cc) return null;
      const [a, b] = [map.from(w0), map.from(add(w0, d))];
      const r = faceDrag(cc, t, { x: b.x - a.x, y: b.y - a.y }, free, 8 / v.s);
      if (!r) return null;
      s.run(r.command.name, r.command.params);
      return {
        at: map.to(r.at),
        label: r.label,
        guides: r.guides.map(([p, o]) => [map.to(p), map.to(o)] as const),
      };
    },
  };
}
