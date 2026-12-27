// Tahy v editoru skříně přes společnou službu tahu (standard-rucni-kresleni RK2, E4e): značka řezu v půdorysu a v čele,
// výřez dílce v pohledu, kde dílec leží v rovině výkresu (záda na čele, bok v řezu, dno v půdorysu), a
// úchytka na čele. Přichycení počítá jádro (snapEditorCut, cutoutSnap, handleDrag); Alt = volně, číslo =
// posun o přesnou délku, Esc zruší, celý tah = jeden krok Zpět.
import {
  isDerivedCutout,
  boardPlaneMap,
  boardPlaneView,
  cabinetHandles,
  cutoutPolygon,
  cutoutSnap,
  editorCutOf,
  handleAt,
  handleDrag,
  pointInPolygon,
  viewMap,
  type Cutout,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { PlaneDragHost } from '../../interaction/plane-drag.ts';
import { cutCabinet, flipCut } from '../../session/cabinet-cut.ts';
import type { Session } from '../../session/session.ts';
import { cutAt, cutHit, type CutView } from './cut-drag.ts';
import type { EditorViewKind } from './editor-drawing.ts';

type Mark = ReturnType<Session['editor']['mark']>;
const add = (a: Vec2, b: Vec2) => ({ x: a.x + b.x, y: a.y + b.y });

/** Živé změny příkazy: značka na začátku, vrácení mezi kroky, jeden krok Zpět na konci. */
function live(s: Session, label: string, click: () => void) {
  let mark: Mark | null = null;
  return {
    begin: () => void (mark = s.editor.mark()),
    rollback: () => void (mark && s.editor.rollback(mark)),
    cancel: () => s.changed(),
    commit: () => {
      if (mark) s.editor.squash(mark, label);
      s.changed();
    },
    click,
  };
}

/** Značka řezu v půdorysu a v čele (cabinet.setEditorCut až při puštění; náhled přes `preview`); klik na šipku otočí směr. */
export function cutDragHost(
  s: Session,
  id: string,
  view: CutView,
  v: Viewport,
  q: Vec2,
  preview: (at: number | null) => void,
  tap: () => void,
): PlaneDragHost | null {
  const found = s.model.cabinets?.[id];
  const c = found && cutCabinet(found);
  const part = c && cutHit(v, s.model, c, view, q);
  if (!c || !part) return null;
  let at: number | null = null;
  return {
    begin: () => undefined,
    rollback: () => preview((at = null)),
    cancel: () => s.changed(),
    apply(d, free) {
      const w = add(v.toWorld(q), d);
      at = cutAt(v, s.model, c, view, v.toScreen(w), free);
      preview(at);
      return { at: w, label: null };
    },
    commit: () => {
      preview(null);
      if (at !== null && Math.abs(at - editorCutOf(c)) > 0.05)
        s.run('cabinet.setEditorCut', { cabinetId: id, at });
      else s.changed();
    },
    click: () => {
      preview(null);
      if (part === 'arrow') flipCut(s, c);
      else tap();
    },
  };
}

/** Ruční výřez dílce pod bodem pohledu (dílec v rovině výkresu). */
export function boardCutoutAt(s: Session, id: string, kind: EditorViewKind, w: Vec2) {
  const c = s.model.cabinets?.[id];
  if (!c) return null;
  for (const b of c.boards) {
    if (boardPlaneView(b) !== kind || !b.cutouts?.length) continue;
    const uv = boardPlaneMap(s.model, c, b).from(w);
    const cut = b.cutouts.find((x) => !isDerivedCutout(x) && pointInPolygon(uv, cutoutPolygon(x)));
    if (cut) return { b, cut };
  }
  return null;
}

/** Tah výřezu dílce s přichycením k hranám a osám dílce a k jiným výřezům (cutout.update). */
export function cutoutDragHost(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  click: () => void,
): PlaneDragHost | null {
  const c = s.model.cabinets?.[id];
  const w0 = v.toWorld(q);
  const hit = c && boardCutoutAt(s, id, kind, w0);
  if (!c || !hit) return null;
  const map = boardPlaneMap(s.model, c, hit.b);
  const host = { cabinetId: id, boardId: hit.b.id };
  const cut0: Cutout = hit.cut;
  return {
    ...live(s, 'Posunout výřez', click),
    apply(d, free) {
      const [a, b] = [map.from(w0), map.from(add(w0, d))];
      const snap = cutoutSnap(s.model, host, cut0, { x: b.x - a.x, y: b.y - a.y }, free ? 0 : 8 / v.s);
      const at = {
        x: Math.round((cut0.x + snap.delta.x) * 10) / 10,
        y: Math.round((cut0.y + snap.delta.y) * 10) / 10,
      };
      s.run('cutout.update', { ...host, cutoutId: cut0.id, ...at });
      return { at: map.to(at), label: snap.label };
    },
  };
}

/** Tah úchytky na čele (cabinet.setHandle: nahoře / uprostřed / dole, odsazení od hran). */
export function handleDragHost(
  s: Session,
  id: string,
  v: Viewport,
  q: Vec2,
  click: () => void,
): PlaneDragHost | null {
  const c = s.model.cabinets?.[id];
  if (!c) return null;
  const map = viewMap(s.model, c, 'front');
  const w0 = v.toWorld(q);
  const frontId = handleAt(s.model, c, map.from(w0), 3 / v.s);
  const box = frontId && cabinetHandles(c, s.model).find((h) => h.frontId === frontId)?.box;
  if (!frontId || !box) return null;
  const centre = { x: box.x + box.dx / 2, y: box.z + box.dz / 2 };
  return {
    ...live(s, 'Posunout úchytku', click),
    apply(d, free) {
      const [a, b] = [map.from(w0), map.from(add(w0, d))];
      const p = { x: centre.x + b.x - a.x, y: centre.y + b.y - a.y };
      const cc = s.model.cabinets?.[id];
      const h = cc && handleDrag(s.model, cc, frontId, p, free, 8 / v.s);
      if (!h) return null;
      s.run('cabinet.setHandle', h.params);
      return { at: map.to(p), label: h.label };
    },
  };
}
