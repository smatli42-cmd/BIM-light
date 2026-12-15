// Tah vlastní kóty v editoru skříně (připomínka uživatele 2026-12-11 – 4): kótovací čáru kterékoli vlastní
// kóty jde přetáhnout (odsazení, libovolně daleko mimo skříň), body vybrané kóty za úchopy (s přichycením
// k dílcům). Model se mění živě příkazem cabinet.setDim přes společnou službu tahu (Alt bez přichycení,
// číslo, Esc), celý tah = jeden krok Zpět; bez posunu = klik.
import {
  dimAnchorsFor,
  editorSnapRef,
  resolveDimPoints,
  userDimGeometry,
  viewMap,
  type CabinetDim,
  type CabinetDimView,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import type { Session } from '../../session/session.ts';
import type { PlaneDragHost, PlaneDragStep } from '../../interaction/plane-drag.ts';
import { flag } from '../../flags.ts';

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

function apply(s: Session, id: string, hit: Hit, w: Vec2, free: boolean, tol: number): PlaneDragStep | null {
  const c = s.model.cabinets?.[id];
  if (!c) return null;
  const map = viewMap(s.model, c, hit.dim.view);
  if (hit.point === null) {
    const { pts, h } = userDimGeometry(s.model, c, hit.dim);
    const a = pts[0] as Vec2;
    s.run('cabinet.setDim', { cabinetId: id, dimId: hit.dim.id, offset: h ? w.y - a.y : w.x - a.x });
    return { at: w, label: null };
  }
  const ref = free
    ? { p: w, boardId: null }
    : editorSnapRef(s.model, c, hit.dim.view, w, tol, flag('atyp-a1'));
  const snapped = ref.p;
  const p = map.from(snapped);
  const points = hit.dim.points.map((x, i) => (i === hit.point ? p : x));
  // Řídicí kóta (A1a): přetažený bod u hrany dílce dostane odkaz, ostatní body si ho nechají.
  const keep = (resolveDimPoints(c, hit.dim) ?? hit.dim.points).map((x, i) => (i === hit.point ? p : x));
  const anchors = flag('atyp-a1')
    ? {
        points: keep,
        anchors: dimAnchorsFor(
          c,
          hit.dim.view,
          keep,
          keep.map((_, i) => (i === hit.point ? ref.boardId : null)),
        ).map((a, i) => (i === hit.point ? a : (hit.dim.anchors?.[i] ?? null))),
      }
    : { points };
  s.run('cabinet.setDim', { cabinetId: id, dimId: hit.dim.id, ...anchors });
  const moved = Math.hypot(snapped.x - w.x, snapped.y - w.y) > 1e-6;
  return { at: snapped, label: moved ? 'dílec' : null };
}

/** Hostitel tahu kóty pod kurzorem (společná služba tahu, standard RK2); null = žádná kóta. */
export function userDimDragHost(
  s: Session,
  id: string,
  view: CabinetDimView,
  v: Viewport,
  q: Vec2,
  click: () => void,
): PlaneDragHost | null {
  const hit = userDimHit(s, id, view, v, q);
  if (!hit) return null;
  const w0 = v.toWorld(q);
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  return {
    begin: () => void (mark = s.editor.mark()),
    rollback: () => void (mark && s.editor.rollback(mark)),
    cancel: () => s.changed(),
    apply: (d, free) => apply(s, id, hit, { x: w0.x + d.x, y: w0.y + d.y }, free, 8 / v.s),
    commit: () => {
      if (mark) s.editor.squash(mark, hit.point === null ? 'Odsadit kótu' : 'Posunout bod kóty');
      s.changed();
    },
    click,
  };
}
