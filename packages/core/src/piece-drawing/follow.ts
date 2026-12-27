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
import { axesOf, leadId, onAxes, toAxes, type PieceAxes } from './axes.ts';
import { piecePlace, pieceLine, type PiecePlace } from './lines.ts';
import { pieceDrawingName, pieceSectionName, pieceSections, pieceViews3d, sameIds } from './names.ts';
import { handAnnotations } from './relink.ts';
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

/**
 * Výkres smazaného kusu převezme stejný kus i s kótami a popiskami pohledů. Volá se před úklidem kót k smazaným
 * kusům (commands/follow.ts), jinak by zanikly.
 */
export function handOverPieces(b: Model, after: Model, notes?: string[]): Model {
  let m = after;
  for (const d of pieceDrawingsOf(after)) {
    if (targetIds(m, d.targetId).length) continue;
    const next = heir(b, m, d);
    if (!next) continue;
    const [was, now] = [targetIds(b, d.targetId), targetIds(m, next)];
    const map = new Map([[d.targetId, next], ...was.map((id, i) => [id, now[i] ?? next] as const)]);
    m = put(handAnnotations(m, d.id, map), { ...d, targetId: next });
    const name = pieceDrawingName(b, b.pieceDrawings?.[d.id] ?? d);
    notes?.push(`Výkres kusu „${name}“ zůstal i s kótami – patří teď dalšímu stejnému kusu`);
  }
  return m;
}

/** Výkresy bez kusu: předat stejnému kusu, nebo zrušit s hláškou. */
function followTargets(b: Model, after: Model, notes?: string[]): Model {
  let m = handOverPieces(b, after, notes);
  for (const d of pieceDrawingsOf(m)) {
    const live = targetIds(m, d.targetId).length ? liveParts(m, d) : null;
    if (live) {
      if (live !== d) m = put(m, live);
      continue;
    }
    const name = pieceDrawingName(b, b.pieceDrawings?.[d.id] ?? d);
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

/** Osy, podle kterých se pozná posun výkresu: kus před příkazem i po něm, u nahrazeného kusu jeho protějšek. */
function axesPair(b: Model, m: Model, d: PieceDrawing): readonly [PieceAxes, PieceAxes] | null {
  const was = b.pieceDrawings?.[d.id];
  if (!was) return null;
  const old = scopeOf(b, was);
  const same = [...scopeOf(m, d)].find((id) => old.has(id) && axesOf(m, id) && axesOf(b, id));
  const [from, to] = same ? [same, same] : [leadId(b, was), leadId(m, d)];
  const [p, q] = [from ? axesOf(b, from) : null, to ? axesOf(m, to) : null];
  return p && q ? [p, q] : null;
}

const samePlace = (s: Section, points: readonly Vec2[], plane?: number) =>
  s.direction === 'left' &&
  s.points.length === points.length &&
  s.points.every((p, i) => dist(p, points[i] as Vec2) < 1e-6) &&
  Math.abs((s.piece?.plane ?? 0) - (plane ?? 0)) < 1e-6;

type PieceSection = Section & { readonly piece: PieceViewRef };

function followSection(b: Model, m: Model, d: PieceDrawing, p: PiecePlace, s: PieceSection): Model {
  const line = pieceLine(m, d, p, s.piece.side, s.piece.at, s.piece.look);
  const name = s.piece.named ? s.name : pieceSectionName(m, d, s);
  const { plane: _p, ...ref } = s.piece;
  const still = samePlace(s, line.points, line.plane) && name === s.name;
  const next: Section = still
    ? s
    : {
        ...s,
        name,
        points: line.points,
        direction: 'left',
        piece: { ...ref, ...(line.plane !== undefined && { plane: line.plane }) },
      };
  const out = still ? m : { ...m, sections: { ...m.sections, [s.id]: next } };
  // Kus jen výš nebo níž čáru pohledu nemění, výkres ale ano (svisle je výška nad ±0,000).
  const was = b.sections[s.id];
  // Otočený řez ukazuje kus zrcadlově na stejném místě listu: texty a ořez zůstanou, kde jsou.
  const pair = was?.piece && was.piece.look === s.piece.look && axesPair(b, m, d);
  if (!was || !pair) return out;
  const [p0, p1] = [onSheet(b, was, pair[0]), onSheet(out, next, pair[1])];
  const v = { x: p1.x - p0.x, y: p1.y - p0.y };
  return Math.hypot(v.x, v.y) < 1e-3 ? out : shiftAnnotations(out, s.id, v);
}

/** Kamera 3D pohledů výkresu jde s kusem. */
function followCameras(b: Model, m: Model, d: PieceDrawing): Model {
  const [from, to] = axesPair(b, m, d) ?? [];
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

/** Střechy beze změny (stěna daleko od nábytku výkresy nepřepočítá). */
function sameRoofs(b: Model, m: Model): boolean {
  if (b.elements === m.elements) return true;
  const [was, now] = [allRoofs(b), allRoofs(m)];
  return was.length === now.length && was.every((r, i) => r === now[i]);
}

/** List pojmenovaný po výkresu (tak ho založí Na list) jde po přečíslování za ním; vlastní název zůstane. */
function renameSheets(b: Model, m: Model, d: PieceDrawing): Model {
  const old = b.pieceDrawings?.[d.id];
  const [was, now] = [old && pieceDrawingName(b, old), pieceDrawingName(m, d)];
  if (!was || was === now) return m;
  const own = new Set([...pieceSections(m, d.id), ...pieceViews3d(m, d.id)].map((v) => v.id));
  const named = Object.values(m.sheets).filter(
    (s) => s.name === was && b.sheets[s.id]?.name === was && s.drawings.some((x) => own.has(x.source.id)),
  );
  if (!named.length) return m;
  return {
    ...m,
    sheets: { ...m.sheets, ...Object.fromEntries(named.map((s) => [s.id, { ...s, name: now }])) },
  };
}

/** Změnilo se na kusu, jeho výkresu nebo pohledech něco? (Ostatní nábytek výkres nepřepočítá.) */
function touched(b: Model, m: Model, d: PieceDrawing): boolean {
  if (b.pieceDrawings?.[d.id] !== d || b.storeys !== m.storeys || b.itemTypes !== m.itemTypes) return true;
  if (!sameRoofs(b, m)) return true;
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
  if (PARTS.every((k) => b[k] === after[k]) && sameRoofs(b, after)) return after;
  let m = followTargets(b, after, notes);
  for (const d of pieceDrawingsOf(m)) {
    if (!touched(b, m, d)) continue;
    m = renameSheets(b, m, d);
    const p = piecePlace(m, d);
    if (!p) continue;
    for (const s of pieceSections(m, d.id)) m = followSection(b, m, d, p, s);
    m = followCameras(b, m, d);
  }
  return m;
}
