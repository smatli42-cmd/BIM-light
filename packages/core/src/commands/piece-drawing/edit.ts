// Úpravy výkresu kusu: název, části, poloha řezu, měřítko všech pohledů najednou a smazání.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { cutReach, piecePlace } from '../../piece-drawing/lines.ts';
import { pieceSections, pieceViews3d } from '../../piece-drawing/names.ts';
import { removePieceDrawing } from '../../piece-drawing/remove.ts';
import {
  isCutSide,
  type PieceCutLook,
  type PieceDrawing,
  type PieceDrawingPart,
} from '../../piece-drawing/types.ts';
import { S } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { checkLook, checkParts, GROUP, LOOK, PARTS, pieceDrawingOf, putPieceDrawing } from './shared.ts';

function withScale(m: Model, d: PieceDrawing, scale: number): Model {
  const sections = Object.fromEntries(pieceSections(m, d.id).map((s) => [s.id, { ...s, scale }]));
  const views3d = Object.fromEntries(pieceViews3d(m, d.id).map((v) => [v.id, { ...v, scale }]));
  return { ...m, sections: { ...m.sections, ...sections }, views3d: { ...m.views3d, ...views3d } };
}

interface UpdateParams {
  readonly drawingId: Id;
  readonly name?: string;
  readonly parts?: readonly PieceDrawingPart[] | null;
  readonly scale?: number;
}

export const pieceDrawingUpdate = defineCommand<UpdateParams>({
  name: 'pieceDrawing.update',
  label: 'Upravit výkres kusu',
  description:
    'Změní výkres kusu: name (prázdný = zase podle kusu), parts = co z kusu ukazuje (null = celý kus), scale = měřítko ' +
    'všech jeho pohledů najednou (jednotlivě section.update).',
  group: GROUP,
  params: S.object(
    {
      drawingId: S.id,
      name: { type: 'string' },
      parts: { oneOf: [PARTS, { type: 'null' }] },
      scale: S.number('měřítko (jmenovatel)', { minimum: 1 }),
    },
    ['drawingId'],
  ),
  examples: [{ drawingId: 'DRAWING_ID', name: 'Pultík', scale: 10 }],
  run(model, p) {
    const { parts: was, ...d } = pieceDrawingOf(model, p.drawingId);
    const parts = p.parts === undefined ? was : p.parts && checkParts(model, d.targetId, p.parts);
    const next: PieceDrawing = {
      ...d,
      ...(p.name !== undefined && { name: p.name.trim() }),
      ...(parts && { parts }),
    };
    const m = putPieceDrawing(model, next);
    if (!piecePlace(m, next)) fail('invalid', 'Vybraná část nemá žádný tvar k nakreslení');
    return { model: p.scale ? withScale(m, next, p.scale) : m };
  },
});

interface SetCutParams {
  readonly sectionId: Id;
  readonly at?: number | null;
  readonly look?: PieceCutLook;
}

export const pieceDrawingSetCut = defineCommand<SetCutParams>({
  name: 'pieceDrawing.setCut',
  label: 'Poloha a směr řezu kusu',
  description:
    'Posune nebo otočí řez ve výkresu kusu: at = mm od levého okraje kusu (section), od čela (sectionLong) nebo od ' +
    'spodku (sectionPlan), null = zase uprostřed mimo příčky a police; look = kam se řez dívá. Co chybí, zůstane.',
  group: GROUP,
  params: S.object(
    { sectionId: S.id, at: { oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }] }, look: LOOK },
    ['sectionId'],
  ),
  examples: [
    { sectionId: 'SECTION_ID', at: 350 },
    { sectionId: 'SECTION_ID', look: 'left' },
  ],
  run(model, p) {
    const s = sectionOf(model, p.sectionId);
    if (!s.piece || !isCutSide(s.piece.side)) fail('invalid', 'Řez nepatří k výkresu kusu');
    if (p.at === undefined && !p.look) fail('invalid-params', 'Zadej polohu (at) nebo směr (look)');
    checkLook(s.piece.side, p.look);
    const place = piecePlace(model, pieceDrawingOf(model, s.piece.drawingId));
    const reach = place ? cutReach(place.box, s.piece.side) : Infinity;
    if (p.at != null && p.at > reach)
      fail('invalid', `Poloha řezu musí být v kusu (0 až ${Math.round(reach)} mm)`);
    const { at: was, ...piece } = s.piece;
    const at = p.at === undefined ? was : (p.at ?? undefined);
    const next = {
      ...s,
      piece: { ...piece, ...(at !== undefined && { at }), ...(p.look && { look: p.look }) },
    };
    return { model: { ...model, sections: { ...model.sections, [s.id]: next } } };
  },
});

export const pieceDrawingDelete = defineCommand<{ drawingId: Id }>({
  name: 'pieceDrawing.delete',
  label: 'Smazat výkres kusu',
  description:
    'Smaže výkres kusu se všemi jeho pohledy, kótami a texty i z listů; kus v modelu zůstane. Jeden pohled smaže ' +
    'section.delete.',
  group: GROUP,
  params: S.object({ drawingId: S.id }, ['drawingId']),
  run(model, p) {
    pieceDrawingOf(model, p.drawingId);
    return { model: removePieceDrawing(model, p.drawingId) };
  },
});
