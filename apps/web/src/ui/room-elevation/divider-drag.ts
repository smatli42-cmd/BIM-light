// Tah dělicí čáry ve výkresu obkladu (návrh dělení ploch 3.3, standard ručního kreslení RK4): čára jde za myší
// s přichycením, napsané číslo ji posune z její polohy o přesnou délku; šipky posunou vybranou čáru o krok.
import {
  elevationDividerById,
  moveDividerParams,
  snapOnPanel,
  toDrawing,
  toPlane,
  type ElevationDividerHit,
  type SnappedOrigin,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import type { ElevationDragHost } from './elevation-drag.ts';
import { selectDivider, selectedDivider, surfaceOf } from './part-actions.ts';

const SNAP_PX = 10;

/** Místo, kam napsané číslo posune čáru nebo bod chycení šikmé čáry (rovina panelu). */
function typedTarget(line: ElevationDividerHit, start: Vec2, v: number, d: Vec2): Vec2 {
  const b = line.boundary;
  if (b.dir === 'v') return { x: b.pos + Math.sign(d.x || 1) * v, y: start.y };
  if (b.dir === 'h') return { x: start.x, y: b.pos + Math.sign(d.y || 1) * v };
  return { x: start.x + d.x * v, y: start.y + d.y * v };
}

/** Proč čára v bodě `q` roviny panelu být nemůže (mimo plochu – zmizela by z výkresu), jinak null. */
export function outsidePanel(line: ElevationDividerHit, q: Vec2): string | null {
  const [b, dir] = [line.panel.box, line.boundary.dir];
  if (dir === 'free') return null;
  const [x, lo, hi] = dir === 'v' ? [q.x, b.u0, b.u1] : [q.y, b.v0, b.v1];
  return x < lo - 0.5 || x > hi + 0.5 ? 'S touto mírou by čára vyšla mimo plochu' : null;
}

/** Hostitel tahu čáry `line` chycené v bodě `start` (rovina panelu); `show` dostává bod náhledu. */
export function dividerDrag(
  s: Session,
  v: Viewport,
  line: ElevationDividerHit,
  screen: Vec2,
  start: Vec2,
  show: { at(p: SnappedOrigin | null): void; commit(): void },
): ElevationDragHost {
  const world = v.toWorld(screen);
  const p = line.panel;
  let exact: Vec2 | null = null;
  return {
    preview: (delta, free) => {
      const room = s.model.rooms[line.roomId];
      const typed = exact;
      exact = null;
      if (typed) return show.at({ point: typed, u: null, v: null });
      const tol = s.elevationEdit.snap && !free ? SNAP_PX / v.s : 0;
      if (room)
        show.at(snapOnPanel(room, p, { x: world.x + delta.x, y: world.y + delta.y }, tol, line.boundary.id));
    },
    clear: () => show.at(null),
    commit: show.commit,
    click: () => selectDivider(s, line),
    typedDelta: (n, dir) => {
      // Směr tahu ve výkresu → v rovině panelu (strop je zrcadlený).
      const d = p.flipV ? { x: dir.x, y: -dir.y } : dir;
      exact = typedTarget(line, start, n, d);
      const at = toDrawing(p, exact);
      return { x: at.x - world.x, y: at.y - world.y };
    },
  };
}

/** Posune vybranou čáru šipkou o `step` mm (model 10, Shift 100, Ctrl 1000; standard 2.7); false = nic. */
export function nudgeDivider(s: Session, id: string, dir: Vec2, step: number): boolean {
  const sel = selectedDivider(s);
  const hit = sel && elevationDividerById(s.model, id, surfaceOf(sel.face), sel.divider);
  if (!hit) return false;
  const b = hit.boundary;
  const from = toDrawing(hit.panel, b.p);
  const to = toPlane(hit.panel, { x: from.x + dir.x * step, y: from.y + dir.y * step });
  if ((b.dir === 'v' && !dir.x) || (b.dir === 'h' && !dir.y)) return true;
  const off = outsidePanel(hit, to);
  if (off) s.toast(off, 'bad');
  else s.run('covering.moveDivider', moveDividerParams(s.model, hit, to, b.p));
  return true;
}
