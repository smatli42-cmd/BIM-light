// Přichycení kresby při tahu (návrh výkresových listů 3.5): k okrajům rámečku, k okrajům a osám jiných kreseb
// a k projekční vazbě – stejné souřadnice modelu pod sebou (půdorys a pohled / řez ve směru osy x) a stejné
// výšky vedle sebe (řezy a pohledy, půdorysy podle osy y). Vazba platí jen mezi kresbami stejného měřítka.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { sectionFrame } from '../section/frame.ts';
import type { PieceViewRef } from '../piece-drawing/types.ts';
import { frameRect, sheetFrame, type Rect } from './formats.ts';
import { drawingRect } from './layout.ts';
import { sourceInfo } from './source.ts';
import type { Sheet, SheetDrawing } from './types.ts';

export type SheetSnapKind = 'frame' | 'edge' | 'axis' | 'projection';

export interface SnapGuide {
  /** Svislá čára v x, nebo vodorovná v y (mm na papíře). */
  readonly axis: 'x' | 'y';
  readonly at: number;
  readonly kind: SheetSnapKind;
}

export interface SheetSnapResult {
  readonly at: Vec2;
  readonly guides: readonly SnapGuide[];
}

/** Světová osa kresby: papír = at + (svět − start) / měřítko. Klíč říká, které souřadnice modelu to jsou. */
interface WorldAxis {
  readonly key: 'wx' | 'wy' | 'z' | `u:${string}`;
  /** Světová souřadnice bodu `anchor`. */
  readonly start: number;
}

const EPS = 1e-6;

/** Osy kresby, které jdou svázat s jinou kresbou (x na papíře, y na papíře). */
function worldAxes(m: Model, d: SheetDrawing): { x?: WorldAxis; y?: WorldAxis } {
  // Otočená kresba má osy prohozené – drží se jen okrajů a os rámečku.
  if (d.rotation) return {};
  if (d.source.kind === 'view')
    return { x: { key: 'wx', start: d.anchor.x }, y: { key: 'wy', start: d.anchor.y } };
  if (d.source.kind !== 'section') return {};
  const sec = m.sections[d.source.id];
  if (!sec || sec.points.length < 2) return {};
  // Pohledy jednoho kusu: řada má společné výšky, půdorys a vodorovný řez společnou osu s čelem.
  if (sec.piece) return pieceAxes(sec.piece, d);
  const f = sectionFrame({ ...sec, depth: sec.depth });
  const y: WorldAxis = { key: 'z', start: d.anchor.y };
  // Osa u řezu jde po ose x modelu jen u pohledu „na sever“ (vpravo = +x); jinak jde vázat jen výška.
  if (Math.abs(f.right.x - 1) < EPS) return { x: { key: 'wx', start: d.anchor.x + f.origin.x }, y };
  return { y };
}

/** Osy pohledu výkresu kusu; klíč nese výkres, ať se neváže k domu ani k jinému kusu. */
function pieceAxes(
  { drawingId, side, plane }: PieceViewRef,
  d: SheetDrawing,
): { x?: WorldAxis; y?: WorldAxis } {
  const x: WorldAxis = { key: `u:${drawingId}`, start: d.anchor.x };
  if (plane !== undefined) return { x };
  const y: WorldAxis = { key: 'z', start: d.anchor.y };
  return side === 'front' || side === 'sectionLong' ? { x, y } : { y };
}

interface Candidate {
  readonly delta: number;
  readonly guide: SnapGuide;
}

function best(list: Candidate[], tol: number): Candidate | null {
  let out: Candidate | null = null;
  for (const c of list)
    if (Math.abs(c.delta) <= tol && (!out || Math.abs(c.delta) < Math.abs(out.delta))) out = c;
  return out;
}

const edges = (r: Rect, axis: 'x' | 'y'): [number, number, number] =>
  axis === 'x' ? [r.x, r.x + r.w / 2, r.x + r.w] : [r.y, r.y + r.h / 2, r.y + r.h];

/** Kandidáti posunu v jedné ose: rámeček, okraje a osy kreseb, projekční vazba. */
function candidates(m: Model, sheet: Sheet, moving: SheetDrawing, r: Rect, axis: 'x' | 'y'): Candidate[] {
  const out: Candidate[] = [];
  const mine = edges(r, axis);
  const frame = frameRect(sheet.format, sheetFrame(sheet));
  const [f0, , f1] = edges(frame, axis);
  out.push({ delta: f0 - mine[0], guide: { axis, at: f0, kind: 'frame' } });
  out.push({ delta: f1 - mine[2], guide: { axis, at: f1, kind: 'frame' } });
  const scale = sourceInfo(m, moving.source)?.scale;
  for (const o of sheet.drawings) {
    if (o.id === moving.id) continue;
    const theirs = edges(drawingRect(m, o), axis);
    theirs.forEach((t, i) => {
      const kind: SheetSnapKind = i === 1 ? 'axis' : 'edge';
      out.push({ delta: t - mine[i as 0 | 1 | 2], guide: { axis, at: t, kind } });
    });
    const target = projectionTarget(m, moving, o, axis);
    if (target === null || !scale) continue;
    const other = worldAxes(m, o)[axis];
    out.push({
      delta: target - moving.at[axis],
      guide: { axis, at: o.at[axis] - (other?.start ?? 0) / scale, kind: 'projection' },
    });
  }
  return out;
}

/**
 * Poloha `at[axis]` kresby `moving`, ve které je v projekční vazbě s kresbou `other` (stejný bod modelu na
 * stejném místě papíru); null = vazba mezi nimi není (jiné měřítko nebo osa).
 */
export function projectionTarget(
  m: Model,
  moving: SheetDrawing,
  other: SheetDrawing,
  axis: 'x' | 'y',
): number | null {
  const scale = sourceInfo(m, moving.source)?.scale;
  const mine = worldAxes(m, moving)[axis];
  const theirs = worldAxes(m, other)[axis];
  if (!scale || !mine || !theirs || mine.key !== theirs.key) return null;
  if (sourceInfo(m, other.source)?.scale !== scale) return null;
  return other.at[axis] - theirs.start / scale + mine.start / scale;
}

/**
 * Přichycená poloha kresby `drawingId` posunuté na `at` (mm papíru). `tol` = tolerance v mm papíru;
 * `free` = bez přichycení (Alt). Projekční vazba má přednost před okraji při stejné vzdálenosti.
 */
export function snapDrawing(
  m: Model,
  sheet: Sheet,
  drawingId: string,
  at: Vec2,
  tol: number,
  free = false,
): SheetSnapResult {
  const d = sheet.drawings.find((x) => x.id === drawingId);
  if (!d || free) return { at, guides: [] };
  const moved: SheetDrawing = { ...d, at };
  const r = drawingRect(m, moved);
  const order = (c: Candidate[]) => [
    ...c.filter((x) => x.guide.kind === 'projection'),
    ...c.filter((x) => x.guide.kind !== 'projection'),
  ];
  const bx = best(order(candidates(m, sheet, moved, r, 'x')), tol);
  const by = best(order(candidates(m, sheet, moved, r, 'y')), tol);
  return {
    at: { x: at.x + (bx?.delta ?? 0), y: at.y + (by?.delta ?? 0) },
    guides: [bx?.guide, by?.guide].filter((g): g is SnapGuide => !!g),
  };
}
