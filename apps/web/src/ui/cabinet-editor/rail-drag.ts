// Tah šatní tyče v čele a řezu editoru skříně (atyp A2, navrh-atyp-nabytek-2 3.7) přes společnou službu tahu
// (standard-rucni-kresleni RK2): výška osy po 10 mm s přichycením k 1 000 / 1 700 / 2 000 nad podlahou
// (jádro railDragZ), Alt = po 1 mm, číslo = posun o přesnou délku, Esc zruší, celý tah = jeden krok Zpět.
import { cabinetRails, laidSpaces, railDragZ, railRef, viewMap, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { PlaneDragHost } from '../../interaction/plane-drag.ts';
import type { Session } from '../../session/session.ts';
import { flag } from '../../flags.ts';
import type { EditorViewKind } from './editor-drawing.ts';

const add = (a: Vec2, b: Vec2) => ({ x: a.x + b.x, y: a.y + b.y });

/** Pevná tyč pod bodem pohledu (čelo x–z, řez y–z) do tol. */
function railAt(s: Session, id: string, kind: 'front' | 'section', p: Vec2, tol: number) {
  const c = s.model.cabinets?.[id];
  return c
    ? (cabinetRails(c).find((r) => {
        const [u0, du] = kind === 'front' ? [r.box.x, r.box.dx] : [r.box.y, r.box.dy];
        const inU = p.x >= u0 - tol && p.x <= u0 + du + tol;
        return r.kind === 'fixed' && inU && p.y >= r.box.z - tol && p.y <= r.box.z + r.box.dz + tol;
      }) ?? null)
    : null;
}

/** Tyče přihrádky tyče `selId` po úpravě (vstup cabinet.setRails): z = nová výška, null = tyč odebrat. */
export function railsWith(s: Session, id: string, selId: string, z: number | null) {
  const c = s.model.cabinets?.[id];
  const { path, railId } = railRef(selId);
  const sp = c && laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel;
  const all = sp?.rails ?? [];
  const rails =
    z === null ? all.filter((t) => t.id !== railId) : all.map((t) => (t.id === railId ? { ...t, z } : t));
  return { cabinetId: id, path, rails };
}

/** Hostitel tahu tyče pod kurzorem (null = žádná pevná tyč, nebo vypnutý přepínač atyp-a2). */
export function railDragHost(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  click: () => void,
): PlaneDragHost | null {
  if (!flag('atyp-a2') || kind === 'plan') return null;
  const c = s.model.cabinets?.[id];
  if (!c) return null;
  const map = viewMap(s.model, c, kind);
  const w0 = v.toWorld(q);
  const p0 = map.from(w0);
  const r = railAt(s, id, kind, p0, 3 / v.s);
  if (!r) return null;
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  return {
    axis: 'y',
    begin: () => void (mark = s.editor.mark()),
    rollback: () => void (mark && s.editor.rollback(mark)),
    apply(d, free) {
      const cc = s.model.cabinets?.[id];
      const p = map.from(add(w0, d));
      const h = cc && railDragZ(cc, r.id, r.z + p.y - p0.y, free, 8 / v.s);
      if (!h) return null;
      s.run('cabinet.setRails', railsWith(s, id, r.id, h.z));
      return { at: map.to({ x: p0.x, y: h.z }), label: h.label };
    },
    cancel: () => s.changed(),
    commit: () => {
      if (mark) s.editor.squash(mark, 'Posunout šatní tyč');
      s.changed();
    },
    click,
  };
}
