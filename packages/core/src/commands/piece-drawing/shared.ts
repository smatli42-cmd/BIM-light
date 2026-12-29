// Společné části příkazů výkresu kusu: vyhledání, kontrola částí a nový pohled.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { axesOf, onAxes } from '../../piece-drawing/axes.ts';
import { cutReach, pieceLine, type PiecePlace } from '../../piece-drawing/lines.ts';
import { looksOf } from '../../piece-drawing/look.ts';
import {
  pieceDrawingName,
  pieceSectionName,
  pieceSections,
  pieceViews3d,
} from '../../piece-drawing/names.ts';
import { targetIds } from '../../piece-drawing/scope.ts';
import {
  isCutSide,
  PIECE_VIEW_SIDES,
  type PieceCutLook,
  type PieceDrawing,
  type PieceDrawingPart,
  type PieceViewSide,
} from '../../piece-drawing/types.ts';
import type { Section } from '../../section/types.ts';
import { nextSectionMark } from '../../section/types.ts';
import { fitCamera } from '../../view-3d/camera.ts';
import { newView3d, type Box3 } from '../../view-3d/types.ts';
import { categoryState } from '../../view/effective.ts';
import { S, type JsonSchema } from '../schema.ts';
import { newSection } from '../section/shape.ts';
import { fail } from '../types.ts';

export const GROUP = 'Výkres kusu';

export const pieceDrawingOf = (m: Model, id: Id): PieceDrawing =>
  m.pieceDrawings?.[id] ?? fail('not-found', `Výkres kusu ${id} neexistuje`);

export const putPieceDrawing = (m: Model, d: PieceDrawing): Model => ({
  ...m,
  pieceDrawings: { ...m.pieceDrawings, [d.id]: d },
});

export const PARTS: JsonSchema = {
  type: 'array',
  minItems: 1,
  items: S.object({ id: S.id, boards: { type: 'array', minItems: 1, items: { type: 'string' } } }, ['id']),
  description:
    'výkres části: id = skříň, předmět nebo deska z kusu, boards = jen tyto dílce skříně (id z cabinet.get: d1…, ' +
    'prof:…, lamely); chybí = celý kus',
};

export const SIDES: JsonSchema = {
  type: 'array',
  minItems: 1,
  items: S.enumOf(PIECE_VIEW_SIDES, 'strana pohledu'),
  description:
    'pohledy: top = půdorys (shora), front = čelo, left / right = bok zleva / zprava, back = zezadu, section = svislý ' +
    'řez napříč, sectionLong = svislý řez podél čela, sectionPlan = vodorovný řez',
};

export const LOOK = S.enumOf(
  ['left', 'right', 'back', 'front'] as const,
  'směr pohledu řezu při pohledu na čelo: section = left / right, sectionLong = back (dozadu) / front (dopředu); ' +
    'sectionPlan se dívá vždy dolů',
);

export function checkLook(side: PieceViewSide, look: PieceCutLook | undefined) {
  if (look && !looksOf(side).includes(look))
    fail(
      'invalid',
      side === 'sectionPlan'
        ? 'Vodorovný řez se dívá vždy dolů'
        : `Tento řez se dívá jen ${looksOf(side).join(' nebo ')}`,
    );
}

/** Ověří, že části patří ke kusu a dílce existují. */
export function checkParts(
  m: Model,
  targetId: Id,
  parts: readonly PieceDrawingPart[],
): readonly PieceDrawingPart[] {
  const own = new Set(targetIds(m, targetId));
  for (const p of parts) {
    const w = m.worktops?.[p.id];
    if (!own.has(p.id) && !w?.cabinetIds.some((id) => own.has(id)))
      fail('invalid', `Část ${p.id} ke kusu nepatří`);
    if (p.boards && !m.cabinets?.[p.id]) fail('invalid', 'Dílce jdou vybrat jen u skříně nebo stolu');
    const known = new Set(m.cabinets?.[p.id]?.boards.map((b) => b.id));
    const gone = p.boards?.find((id) => /^d\d+$/.test(id) && !known.has(id));
    if (gone) fail('not-found', `Dílec ${gone} ve skříni není`);
  }
  return parts;
}

/** Měřítko podle největšího rozměru: malý kus 1:10, běžný 1:20, dlouhá sestava 1:25. */
export function defaultScale({ box: b }: PiecePlace): number {
  const size = Math.max(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
  return size <= 1300 ? 10 : size <= 3600 ? 20 : 25;
}

/**
 * Styl výkresu kusu: styl prvního půdorysu, ale když nábytek šedí nebo skrývá (sada Elektro), styl Projekt, jinak
 * první, který nábytek kreslí naplno (zkušební stavby 5-16).
 */
function pieceStyleId(m: Model): Id {
  const own = Object.values(m.views)[0]?.styleId ?? '';
  const full = (styleId: Id) => {
    const blank = { name: '', styleId, local: {}, elementOverrides: {}, phaseFilterId: null };
    const st = categoryState(m.display, blank, 'furniture');
    return st.visible && !st.halftone;
  };
  if (!m.display.styles[own] || full(own)) return own;
  const styles = Object.values(m.display.styles).filter((st) => full(st.id));
  return (styles.find((st) => st.presetOf === 'project') ?? styles[0])?.id ?? own;
}

/** Nový pohled výkresu; řez dostane další písmeno ve výkresu. */
export function newPieceSection(
  m: Model,
  d: PieceDrawing,
  p: PiecePlace,
  o: {
    readonly id: Id;
    readonly side: PieceViewSide;
    readonly scale: number;
    readonly at?: number;
    readonly look?: PieceCutLook;
  },
): Section {
  const cut = isCutSide(o.side);
  if (o.at !== undefined && (o.at < 0 || o.at > cutReach(p.box, o.side)))
    fail('invalid', `Poloha řezu musí být v kusu (0 až ${Math.round(cutReach(p.box, o.side))} mm)`);
  const line = pieceLine(m, d, p, o.side, o.at, o.look);
  const mark = cut ? nextSectionMark(pieceSections(m, d.id).map((s) => s.mark)) : o.side;
  const s = newSection(m, o.id, cut ? 'section' : 'elevation', {
    ...{
      points: [...line.points],
      direction: 'left',
      scale: o.scale,
      styleId: pieceStyleId(m),
      mark,
      purpose: 'furniture',
      name: mark,
    },
  });
  const made: Section = {
    ...s,
    cabinetChains: true,
    piece: {
      drawingId: d.id,
      side: o.side,
      ...(o.at !== undefined && { at: o.at }),
      ...(o.look && { look: o.look }),
      ...(line.plane !== undefined && { plane: line.plane }),
    },
  };
  return { ...made, name: pieceSectionName(m, d, made) };
}

/** 3D pohled jen s kusem: axonometrie zleva zepředu shora. */
export function withPieceView3d(m: Model, d: PieceDrawing, p: PiecePlace, id: Id, scale: number): Model {
  const { axes: a, box: b } = p;
  const xs = [b.x0, b.x1].flatMap((x) => [b.y0, b.y1].map((y) => onAxes(a, x, y)));
  const box: Box3 = {
    min: { x: Math.min(...xs.map((q) => q.x)), y: Math.min(...xs.map((q) => q.y)), z: b.z0 },
    max: { x: Math.max(...xs.map((q) => q.x)), y: Math.max(...xs.map((q) => q.y)), z: b.z1 },
  };
  const from = { x: -a.right.x - a.back.x, y: -a.right.y - a.back.y, z: 1 };
  const styleId = pieceStyleId(m);
  const v = {
    ...newView3d(id, `${pieceDrawingName(m, d)} – 3D`, styleId),
    projection: 'axonometric' as const,
    camera: fitCamera(box, from, 'axonometric'),
    scale,
    piece: { drawingId: d.id },
  };
  return { ...m, views3d: { ...m.views3d, [id]: v } };
}

export const hasView3d = (m: Model, drawingId: Id): boolean => pieceViews3d(m, drawingId).length > 0;
export const isPiece = (m: Model, id: Id): boolean => targetIds(m, id).some((x) => axesOf(m, x));
