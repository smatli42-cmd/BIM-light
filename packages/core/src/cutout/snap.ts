// Přichycení výřezu při tažení v půdorysu (připomínka uživatele 2026-12-13 / 2): hrana nebo osa výřezu se
// přichytí k hraně desky, k bokům a ose skříňky a k hranám a osám jiných výřezů – v soustavě výřezu (skříňka
// pod ním; v dílci skříně hrany a osy dílce), každá osa zvlášť. Jen počítá; posun dělá cutout.update / cutout.move.
import { cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { worktopCabinets, worktopGeometry } from '../worktop/geometry.ts';
import { cutoutBounds, cutoutFrame, type CutoutHostRef } from './place.ts';
import type { Cutout } from './types.ts';

interface Line {
  readonly at: number;
  readonly label: string;
}

/** Přímky přichycení v soustavě výřezu: x (svislé po čele) a y (napříč). */
function targets(m: Model, h: CutoutHostRef, c: Cutout) {
  const f = cutoutFrame(m, h, c);
  const xs: Line[] = [];
  const ys: Line[] = [];
  const w = h.worktopId ? m.worktops?.[h.worktopId] : undefined;
  if (!w) return boardTargets(m, h, c, f, xs, ys);
  for (const o of worktopGeometry(m, w)?.outline ?? [])
    o.outer.forEach((p) => {
      const l = toLocal(f, p);
      xs.push({ at: l.x, label: 'hrana desky' });
      ys.push({ at: l.y, label: 'hrana desky' });
    });
  for (const cab of worktopCabinets(m, w)) {
    const k = cabinetBox(cab);
    const cf = cabinetFrame(m, cab);
    const [a, b] = [toPlan(cf, k.x, k.y), toPlan(cf, k.x + k.dx, k.y)].map((p) => toLocal(f, p).x) as [
      number,
      number,
    ];
    xs.push({ at: a, label: 'bok skříňky' }, { at: b, label: 'bok skříňky' });
    xs.push({ at: (a + b) / 2, label: 'osa skříňky' });
  }
  otherCutouts(f, w.cutouts ?? [], c, xs, ys);
  return { f, xs, ys };
}

/** Dílec skříně (standard-rucni-kresleni RK2): hrany a osy dílce, hrany a osy jeho jiných výřezů. */
function boardTargets(m: Model, h: CutoutHostRef, c: Cutout, f: CabinetFrame, xs: Line[], ys: Line[]) {
  const b = m.cabinets?.[h.cabinetId ?? '']?.boards.find((x) => x.id === h.boardId);
  if (b) {
    xs.push({ at: 0, label: 'hrana dílce' }, { at: b.length, label: 'hrana dílce' });
    xs.push({ at: b.length / 2, label: 'osa dílce' });
    ys.push({ at: 0, label: 'hrana dílce' }, { at: b.width, label: 'hrana dílce' });
    ys.push({ at: b.width / 2, label: 'osa dílce' });
    otherCutouts(f, b.cutouts ?? [], c, xs, ys);
  }
  return { f, xs, ys };
}

function otherCutouts(f: CabinetFrame, cs: readonly Cutout[], c: Cutout, xs: Line[], ys: Line[]) {
  for (const o of cs) {
    if (o.id === c.id) continue;
    const k = cutoutBounds(f, o);
    xs.push({ at: k.x0, label: 'hrana výřezu' }, { at: k.x1, label: 'hrana výřezu' });
    xs.push({ at: (k.x0 + k.x1) / 2, label: 'osa výřezu' });
    ys.push({ at: k.y0, label: 'hrana výřezu' }, { at: k.y1, label: 'hrana výřezu' });
    ys.push({ at: (k.y0 + k.y1) / 2, label: 'osa výřezu' });
  }
}

/** Nejbližší přichycení jedné osy: hrany a osa výřezu (posunuté o `d`) k přímkám do `tol`. */
function snapAxis(edges: readonly number[], d: number, lines: readonly Line[], tol: number) {
  let best: { shift: number; label: string } | null = null;
  for (const e of edges)
    for (const l of lines) {
      const shift = l.at - (e + d);
      if (Math.abs(shift) <= tol && (!best || Math.abs(shift) < Math.abs(best.shift)))
        best = { shift, label: l.label };
    }
  return best;
}

/**
 * Posun výřezu o `delta` (souřadnice hostitele) s přichycením do `tol` mm: vrací upravený posun a popisek
 * přichycení (null = bez přichycení). `along` = přichytit jen v tomhle směru (čelo hloubku neukazuje).
 */
export function cutoutSnap(
  m: Model,
  h: CutoutHostRef,
  c: Cutout,
  delta: Vec2,
  tol: number,
  along?: Vec2,
): { delta: Vec2; label: string | null } {
  const { f, xs, ys } = targets(m, h, c);
  const k = cutoutBounds(f, c);
  const dx = delta.x * f.ex.x + delta.y * f.ex.y;
  const dy = delta.x * f.ey.x + delta.y * f.ey.y;
  const seen = (e: Vec2) => !along || Math.abs(e.x * along.x + e.y * along.y) > 0.7;
  const sx = seen(f.ex) ? snapAxis([k.x0, k.x1, (k.x0 + k.x1) / 2], dx, xs, tol) : null;
  const sy = seen(f.ey) ? snapAxis([k.y0, k.y1, (k.y0 + k.y1) / 2], dy, ys, tol) : null;
  const [rx, ry] = [dx + (sx?.shift ?? 0), dy + (sy?.shift ?? 0)];
  return {
    delta: { x: f.ex.x * rx + f.ey.x * ry, y: f.ex.y * rx + f.ey.y * ry },
    label: [sx?.label, sy?.label].filter(Boolean).join(' · ') || null,
  };
}
