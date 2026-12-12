// Tah vlastní kóty v editoru skříně (připomínka uživatele 2026-12-11 – 4): kótovací čáru kterékoli vlastní
// kóty jde přetáhnout (odsazení, libovolně daleko mimo skříň), body vybrané kóty za úchopy (s přichycením
// k dílcům). Model se mění živě příkazem cabinet.setDim, celý tah = jeden krok Zpět; bez posunu = klik.
import {
  editorSnap,
  userDimGeometry,
  viewMap,
  type CabinetDim,
  type CabinetDimView,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import type { Session } from '../../session/session.ts';

const START_PX = 3;
const GRIP_PX = 7;
const LINE_PX = 5;

type Hit = { dim: CabinetDim; point: number | null };

/** Úchop bodu vybrané kóty, jinak kótovací čára kterékoli kóty pohledu pod kurzorem. */
export function userDimHit(s: Session, id: string, view: CabinetDimView, v: Viewport, q: Vec2): Hit | null {
  const c = s.model.cabinets?.[id];
  if (!c) return null;
  const own = (c.dims ?? []).filter((d) => d.view === view);
  const pick = own.find((d) => d.id === pickedDimOf(id, s));
  if (pick) {
    const { pts } = userDimGeometry(s.model, c, pick);
    const i = pts.findIndex((p) => {
      const e = v.toScreen(p);
      return Math.hypot(e.x - q.x, e.y - q.y) <= GRIP_PX;
    });
    if (i >= 0) return { dim: pick, point: i };
  }
  for (const d of own) {
    const { pts, h, at } = userDimGeometry(s.model, c, d);
    const along = pts.map((p) => (h ? p.x : p.y));
    const [lo, hi] = [Math.min(...along), Math.max(...along)];
    const [a, b] = h
      ? [v.toScreen({ x: lo, y: at }), v.toScreen({ x: hi, y: at })]
      : [v.toScreen({ x: at, y: lo }), v.toScreen({ x: at, y: hi })];
    const inside = h
      ? q.x >= Math.min(a.x, b.x) && q.x <= Math.max(a.x, b.x)
      : q.y >= Math.min(a.y, b.y) && q.y <= Math.max(a.y, b.y);
    const off = h ? Math.abs(q.y - a.y) : Math.abs(q.x - a.x);
    if (inside && off <= LINE_PX) return { dim: d, point: null };
  }
  return null;
}

function apply(s: Session, id: string, hit: Hit, w: Vec2, tol: number) {
  const c = s.model.cabinets?.[id];
  if (!c) return;
  const map = viewMap(s.model, c, hit.dim.view);
  if (hit.point === null) {
    const { pts, h } = userDimGeometry(s.model, c, hit.dim);
    const a = pts[0] as Vec2;
    return void s.run('cabinet.setDim', {
      cabinetId: id,
      dimId: hit.dim.id,
      offset: h ? w.y - a.y : w.x - a.x,
    });
  }
  const p = map.from(editorSnap(s.model, c, hit.dim.view, w, tol));
  const points = hit.dim.points.map((x, i) => (i === hit.point ? p : x));
  s.run('cabinet.setDim', { cabinetId: id, dimId: hit.dim.id, points });
}

/** Začne tah kóty, když je pod kurzorem; `click` = puštění bez posunu. Vrací, jestli převzal stisk. */
export function startUserDimDrag(
  s: Session,
  id: string,
  view: CabinetDimView,
  v: Viewport,
  q: Vec2,
  at: (e: MouseEvent) => Vec2,
  click: () => void,
): boolean {
  const hit = userDimHit(s, id, view, v, q);
  if (!hit) return false;
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  const move = (e: MouseEvent) => {
    const p = at(e);
    if (!mark && Math.hypot(p.x - q.x, p.y - q.y) < START_PX) return;
    if (mark) s.editor.rollback(mark);
    else mark = s.editor.mark();
    apply(s, id, hit, v.toWorld(p), 8 / v.s);
  };
  const up = () => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
    if (!mark) return click();
    s.editor.squash(mark, hit.point === null ? 'Odsadit kótu' : 'Posunout bod kóty');
    s.changed();
  };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
  return true;
}
