// Výkres kusu po každém příkazu (základy 4 a 16): čáry pohledů v osách kusu, názvy za kusem, 3D kamera s kusem.
// Smazaný kus předá výkres stejnému kusu v projektu; když žádný není, zaniká výkres i jeho kresby na listech
// a program to ohlásí – nikdy nezůstane rozbitý.
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import type { Point3 } from '../view-3d/types.ts';
import { axesOf, onAxes, toAxes, type PieceAxes } from './axes.ts';
import { piecePlace, pieceLine, type PiecePlace } from './lines.ts';
import { pieceDrawingName, pieceSectionName, pieceSections, pieceViews3d, sameIds } from './names.ts';
import { removePieceDrawing, removePieceViews, sheetsWith } from './remove.ts';
import { pieceDrawingsOf, scopeOf, targetIds } from './scope.ts';
import { shiftAnnotations } from './shift.ts';
import type { PieceDrawing, PieceViewRef } from './types.ts';

const PARTS = [
  'cabinets',
  'items',
  'itemTypes',
  'worktops',
  'furnitureAssemblies',
  'storeys',
  'sections',
  'views3d',
  'pieceDrawings',
] as const satisfies readonly (keyof Model)[];

const put = (m: Model, d: PieceDrawing): Model => ({
  ...m,
  pieceDrawings: { ...m.pieceDrawings, [d.id]: d },
});

/** Díly výkresu části, které v modelu ještě jsou; null = žádný nezbyl. */
function liveParts(m: Model, d: PieceDrawing): PieceDrawing | null {
  if (!d.parts) return d;
  const parts = d.parts.flatMap((p) => {
    const c = m.cabinets?.[p.id];
    if (!c && !m.items?.[p.id] && !m.worktops?.[p.id]) return [];
    if (!p.boards || !c) return [p];
    // Profilový díl nebo kování nemá záznam v dílcích – ověří ho kresba (nic nenakreslí).
    const known = new Set(c.boards.map((b) => b.id));
    const boards = p.boards.filter((id) => known.has(id) || id.includes(':') || !/^d\d+$/.test(id));
    return boards.length === p.boards.length ? [p] : boards.length ? [{ ...p, boards }] : [];
  });
  if (!parts.length) return null;
  return parts.length === d.parts.length && parts.every((p, i) => p === d.parts?.[i]) ? d : { ...d, parts };
}

/** Stejný kus, který po smazání zbyl a svůj výkres nemá. */
function heir(b: Model, m: Model, d: PieceDrawing): Id | undefined {
  if (d.parts) return undefined;
  const taken = new Set(pieceDrawingsOf(m).flatMap((x) => (x.parts ? [] : [x.targetId])));
  return sameIds(b, d.targetId).find((id) => id !== d.targetId && !taken.has(id) && targetIds(m, id).length);
}

/** Výkresy bez kusu: předat stejnému kusu, nebo zrušit s hláškou. */
function followTargets(b: Model, after: Model, notes?: string[]): Model {
  let m = after;
  for (const d of pieceDrawingsOf(after)) {
    const live = targetIds(m, d.targetId).length ? liveParts(m, d) : null;
    if (live) {
      if (live !== d) m = put(m, live);
      continue;
    }
    const name = pieceDrawingName(b, b.pieceDrawings?.[d.id] ?? d);
    const next = heir(b, m, d);
    if (next) {
      m = put(m, { ...d, targetId: next });
      notes?.push(`Výkres kusu „${name}“ zůstal – patří teď dalšímu stejnému kusu`);
      continue;
    }
    const sheets = sheetsWith(m, d.id);
    m = removePieceDrawing(m, d.id);
    notes?.push(
      `S kusem zanikl i výkres kusu „${name}“ s kótami a texty${sheets ? ` (i na ${sheets === 1 ? 'listu' : `${sheets} listech`})` : ''} – vrátí ho Zpět`,
    );
  }
  const lost = Object.values(m.sections).filter((s) => s.piece && !m.pieceDrawings[s.piece.drawingId]);
  const lost3d = Object.values(m.views3d).filter((v) => v.piece && !m.pieceDrawings[v.piece.drawingId]);
  return removePieceViews(m, [...lost, ...lost3d].map((x) => x.id)); // prettier-ignore
}

/** Bod os kusu na výkrese pohledu. */
function onSheet(m: Model, s: Section, a: PieceAxes): Vec2 {
  const f = effectiveFrame(m.sectionPresets, s);
  const { u, d } = toFrame(f, a.origin);
  return { x: u, y: f.turn === undefined ? a.z0 : d };
}

/** Kus, podle kterého se pozná posun výkresu: je v modelu před příkazem i po něm. */
const commonId = (b: Model, m: Model, d: PieceDrawing): Id | undefined => {
  const was = b.pieceDrawings?.[d.id];
  if (!was) return undefined;
  if (was.targetId !== d.targetId) return undefined;
  return [...scopeOf(m, d)].find((id) => axesOf(m, id) && axesOf(b, id));
};

const samePlace = (s: Section, points: readonly Vec2[], plane?: number) =>
  s.direction === 'left' &&
  s.points.length === points.length &&
  s.points.every((p, i) => dist(p, points[i] as Vec2) < 1e-6) &&
  Math.abs((s.piece?.plane ?? 0) - (plane ?? 0)) < 1e-6;

type PieceSection = Section & { readonly piece: PieceViewRef };

function followSection(b: Model, m: Model, d: PieceDrawing, p: PiecePlace, s: PieceSection): Model {
  const line = pieceLine(m, d, p, s.piece.side, s.piece.at);
  const name = s.piece.named ? s.name : pieceSectionName(m, d, s);
  if (samePlace(s, line.points, line.plane) && name === s.name) return m;
  const { plane: _p, ...ref } = s.piece;
  const next: Section = {
    ...s,
    name,
    points: line.points,
    direction: 'left',
    piece: { ...ref, ...(line.plane !== undefined && { plane: line.plane }) },
  };
  const out = { ...m, sections: { ...m.sections, [s.id]: next } };
  const was = b.sections[s.id];
  const id = was?.piece && commonId(b, m, d);
  const [from, to] = id ? [axesOf(b, id), axesOf(m, id)] : [];
  if (!was || !from || !to) return out;
  const [p0, p1] = [onSheet(b, was, from), onSheet(out, next, to)];
  const v = { x: p1.x - p0.x, y: p1.y - p0.y };
  return Math.hypot(v.x, v.y) < 1e-3 ? out : shiftAnnotations(out, s.id, v);
}

/** Kamera 3D pohledů výkresu jde s kusem. */
function followCameras(b: Model, m: Model, d: PieceDrawing): Model {
  const id = commonId(b, m, d);
  const [from, to] = id ? [axesOf(b, id), axesOf(m, id)] : [];
  if (!from || !to || JSON.stringify(from) === JSON.stringify(to)) return m;
  const move = (p: Point3): Point3 => {
    const q = toAxes(from, p);
    return { ...onAxes(to, q.x, q.y), z: p.z - from.z0 + to.z0 };
  };
  const views3d = { ...m.views3d };
  for (const v of pieceViews3d(m, d.id)) {
    const k = v.camera;
    if (k && b.views3d[v.id]?.camera === k)
      views3d[v.id] = { ...v, camera: { ...k, position: move(k.position), target: move(k.target) } };
  }
  return { ...m, views3d };
}

/** Změnilo se na kusu, jeho výkresu nebo pohledech něco? (Ostatní nábytek výkres nepřepočítá.) */
function touched(b: Model, m: Model, d: PieceDrawing): boolean {
  if (b.pieceDrawings?.[d.id] !== d || b.storeys !== m.storeys || b.itemTypes !== m.itemTypes) return true;
  if (b.elements !== m.elements && allRoofs(m).length) return true;
  if (b.furnitureAssemblies?.[d.targetId] !== m.furnitureAssemblies?.[d.targetId]) return true;
  const [was, now] = [scopeOf(b, d), scopeOf(m, d)];
  if (was.size !== now.size) return true;
  const rec = (x: Model, id: Id) => x.cabinets?.[id] ?? x.items?.[id] ?? x.worktops?.[id];
  if ([...now].some((id) => rec(b, id) !== rec(m, id))) return true;
  return pieceSections(m, d.id).some((s) => b.sections[s.id] !== s);
}

export function followPieces(b: Model, after: Model, notes?: string[]): Model {
  if (!Object.keys(after.pieceDrawings ?? {}).length && !Object.keys(b.pieceDrawings ?? {}).length)
    return after;
  if (PARTS.every((k) => b[k] === after[k]) && (b.elements === after.elements || !allRoofs(after).length))
    return after;
  let m = followTargets(b, after, notes);
  for (const d of pieceDrawingsOf(m)) {
    if (!touched(b, m, d)) continue;
    const p = piecePlace(m, d);
    if (!p) continue;
    for (const s of pieceSections(m, d.id)) m = followSection(b, m, d, p, s);
    m = followCameras(b, m, d);
  }
  return m;
}
