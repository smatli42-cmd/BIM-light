// Výkres kusu nábytku jedním příkazem (připomínka uživatele 2026-12-26; Revit „Create Assembly Views“): pohledy jen na
// kus, natočené podle jeho os. Stejný kus použitý víckrát má výkres jeden; opakované volání jen doplní, co chybí.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { piecePlace } from '../../piece-drawing/lines.ts';
import { cutFromEditor } from '../../piece-drawing/look.ts';
import { drawingOfPiece, pieceDrawingName, pieceSections } from '../../piece-drawing/names.ts';
import { DEFAULT_SIDES, isCutSide, PIECE_VIEW_SIDES, type PieceCutLook, type PieceDrawing, type PieceDrawingPart, type PieceViewSide } from '../../piece-drawing/types.ts'; // prettier-ignore
import { S } from '../schema.ts';
import { putSection } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { checkLook, checkParts, defaultScale, GROUP, hasView3d, isPiece, LOOK, newPieceSection, PARTS, pieceDrawingOf, putPieceDrawing, SIDES, withPieceView3d } from './shared.ts'; // prettier-ignore

interface CreateParams {
  readonly targetId: Id;
  readonly parts?: readonly PieceDrawingPart[];
  readonly sides?: readonly PieceViewSide[];
  readonly view3d?: boolean;
  readonly name?: string;
  readonly scale?: number;
}

const samePiece = (a: PieceDrawing, p: CreateParams) =>
  a.targetId === p.targetId && JSON.stringify(a.parts) === JSON.stringify(p.parts);

/** Výkres, do kterého se pohledy přidají: stejná část, u celého kusu i výkres stejného kusu. */
const existing = (m: Model, p: CreateParams): PieceDrawing | null =>
  p.parts
    ? (Object.values(m.pieceDrawings ?? {}).find((d) => samePiece(d, p)) ?? null)
    : drawingOfPiece(m, p.targetId);

export const pieceDrawingCreate = defineCommand<CreateParams>({
  name: 'pieceDrawing.create',
  label: 'Výkres kusu',
  description:
    'Samostatný výkres jednoho kusu nábytku přímo z modelu, bez druhé kopie: targetId = skříň, stůl, předmět nebo ' +
    'sestava. Vzniknou pohledy sides (výchozí půdorys, čelo, bok zleva a svislý řez), volitelně 3D (view3d: true); ' +
    'ukazují jen kus, okolí se nekreslí ani nezakrývá, a jsou natočené podle os kusu, i když stojí šikmo. Posun ani ' +
    'otočení kusu výkres a jeho kóty nezmění, úprava kusu se projeví. parts = výkres části (jen vybrané kusy sestavy ' +
    'nebo dílce). Svislý řez skříně převezme polohu a směr z editoru nábytku (cabinet.setEditorCut), změní je ' +
    'pieceDrawing.setCut. Stejný kus použitý víckrát má výkres jeden; další volání doplní chybějící pohledy. Pohledy jsou řezy ' +
    'projektu (section.list, kóty sectionDim, texty draft se sectionId). Na list: pieceDrawing.place.',
  group: GROUP,
  icon: 'section',
  params: S.object(
    {
      targetId: S.id,
      parts: PARTS,
      sides: SIDES,
      view3d: { type: 'boolean', description: 'přidat 3D pohled (axonometrie)' },
      name: { type: 'string', description: 'vlastní název; chybí = označení a název kusu' },
      scale: S.number('měřítko (jmenovatel); chybí = podle velikosti kusu 10, 20 nebo 25', { minimum: 1 }),
    },
    ['targetId'],
  ),
  examples: [
    { targetId: 'CABINET_ID' },
    { targetId: 'ASSEMBLY_ID', sides: ['front', 'top', 'section'], view3d: true },
    { targetId: 'CABINET_ID', parts: [{ id: 'CABINET_ID', boards: ['d4', 'd5'] }], name: 'Zásuvka' },
  ],
  run(model, p, ctx) {
    if (!isPiece(model, p.targetId))
      fail('not-found', `${p.targetId} není skříň, stůl, předmět ani sestava nábytku`);
    if (p.parts) checkParts(model, p.targetId, p.parts);
    const old = existing(model, p);
    const d: PieceDrawing = old ?? {
      id: ctx.newId(),
      name: p.name?.trim() ?? '',
      targetId: p.targetId,
      ...(p.parts && { parts: p.parts }),
    };
    const place = piecePlace(model, d) ?? fail('invalid', 'Kus nemá žádný tvar k nakreslení');
    const have = pieceSections(model, d.id);
    const scale = p.scale ?? have[0]?.scale ?? defaultScale(place);
    const created: Id[] = old ? [] : [d.id];
    let m = old ? model : putPieceDrawing(model, d);
    // Nový výkres bez výběru má základní čtyři pohledy, u hotového se doplní jen vyžádané.
    for (const side of p.sides ?? (old && have.length ? [] : DEFAULT_SIDES)) {
      if (have.some((s) => s.piece.side === side)) continue;
      const cut = side === 'section' ? cutFromEditor(m, d, place) : {};
      const s = newPieceSection(m, d, place, { id: ctx.newId(), side, scale, ...cut });
      m = putSection(m, s);
      created.push(s.id);
    }
    if (p.view3d && !hasView3d(m, d.id)) {
      const id = ctx.newId();
      m = withPieceView3d(m, d, place, id, scale);
      created.push(id);
    }
    const shared = old && !p.parts && old.targetId !== p.targetId;
    return {
      model: m,
      created,
      output: { drawingId: d.id },
      ...(shared && { notes: [`Stejný kus už výkres má: „${pieceDrawingName(m, old)}“ – platí pro oba`] }),
    };
  },
});

interface AddViewParams {
  readonly drawingId: Id;
  readonly side: PieceViewSide;
  readonly at?: number;
  readonly look?: PieceCutLook;
}

export const pieceDrawingAddView = defineCommand<AddViewParams>({
  name: 'pieceDrawing.addView',
  label: 'Přidat pohled kusu',
  description:
    'Přidá do výkresu kusu další pohled nebo řez (řezů smí být víc). at = poloha řezu v mm: u section od levého okraje ' +
    'kusu při pohledu na čelo, u sectionLong od čela dozadu, u sectionPlan od spodku nahoru; chybí = uprostřed mimo ' +
    'příčky a police.',
  group: GROUP,
  params: S.object(
    { drawingId: S.id, side: S.enumOf(PIECE_VIEW_SIDES, 'strana pohledu nebo druh řezu'), at: S.number('poloha řezu (mm)', { minimum: 0 }), look: LOOK }, // prettier-ignore
    ['drawingId', 'side'],
  ),
  examples: [{ drawingId: 'DRAWING_ID', side: 'sectionPlan', at: 400 }],
  run(model, p, ctx) {
    const d = pieceDrawingOf(model, p.drawingId);
    const have = pieceSections(model, d.id);
    if (!isCutSide(p.side) && have.some((s) => s.piece.side === p.side))
      fail('invalid', 'Tento pohled už výkres kusu má');
    if (p.at !== undefined && !isCutSide(p.side)) fail('invalid', 'Polohu má jen řez');
    checkLook(p.side, p.look);
    const place = piecePlace(model, d) ?? fail('invalid', 'Kus nemá žádný tvar k nakreslení');
    const s = newPieceSection(model, d, place, {
      ...{ id: ctx.newId(), side: p.side, scale: have[0]?.scale ?? defaultScale(place) },
      ...(p.at !== undefined && { at: p.at }),
      ...(p.look && { look: p.look }),
    });
    return { model: putSection(model, s), created: [s.id] };
  },
});
