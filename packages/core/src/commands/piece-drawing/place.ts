// Výkres kusu na list: pohledy zarovnané pod sebe a vedle sebe najednou, jedním krokem Zpět. Bez listu vznikne nový
// na nejmenším formátu, kam se vejdou; na list, kde už některé pohledy jsou, se doplní jen zbylé. Zkratka postupu
// Projekt → Pohledy → Výkresy (připomínka uživatele 2026-12-27): položené pohledy zařadí i mezi Pohledy.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { layoutPiece } from '../../piece-drawing/layout.ts';
import { pieceViewRows, setInViews } from '../../piece-drawing/in-views.ts';
import { pieceDrawingName } from '../../piece-drawing/names.ts';
import type { PieceDrawing } from '../../piece-drawing/types.ts';
import { frameRect, sheetFrame, type Rect } from '../../sheet/formats.ts';
import { freeSpot } from '../../sheet/free-spot.ts';
import { drawingRect, PLACE_GAP } from '../../sheet/layout.ts';
import { sheetLook } from '../../sheet/look.ts';
import {
  drawingNumbers,
  drawingTitlePos,
  titleLayout,
  titleLookOf,
  titleRoom,
  titleTemplate,
  titleText,
} from '../../sheet/title.ts';
import { sheetBlockRect } from '../../sheet/title-block.ts';
import type { Sheet, SheetFormat } from '../../sheet/types.ts';
import { S } from '../schema.ts';
import { folderParam, putSheet, sheetOf } from '../sheet/common.ts';
import { sheetCreate } from '../sheet/sheet.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { GROUP, pieceDrawingOf } from './shared.ts';

const FORMATS: readonly SheetFormat[] = (['A4', 'A3', 'A2', 'A1', 'A0'] as const).map((key) => ({
  key,
  landscape: true,
}));

type Layout = ReturnType<typeof layoutPiece>;

const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Kresby rozmístění na listu s levým horním rohem v `corner`. */
function placedOn(s: Sheet, l: Layout, corner: { x: number; y: number }, ctx: CommandContext): Sheet {
  const drawings = l.placed.map((p) => ({
    ...{ id: ctx.newId(), source: p.source, anchor: p.anchor },
    at: { x: corner.x + p.at.x, y: corner.y + p.at.y },
  }));
  return { ...s, drawings: [...s.drawings, ...drawings] };
}

/** Levý horní roh rozmístění v rámečku listu. */
function corner(s: Sheet) {
  const f = frameRect(s.format, sheetFrame(s));
  return { x: f.x + PLACE_GAP, y: f.y + f.h - PLACE_GAP };
}

/** Obdélníky kreseb i jejich titulků na papíře. */
function takenRects(m: Model, s: Sheet): Rect[] {
  const look = sheetLook(m.display);
  const numbers = drawingNumbers(m, s);
  return s.drawings.flatMap((d, i) => {
    const r = drawingRect(m, d);
    const text = titleText(m, d, numbers[i] ?? 0, titleTemplate(m, s, d));
    const own = titleLookOf(m, look, d);
    return [r, titleLayout(own, r, drawingTitlePos(own, d, r), text, titleRoom(s)).rect];
  });
}

/** Vejde se rozmístění i s titulky do rámečku a mimo razítko? */
function fits(m: Model, s: Sheet): boolean {
  const f = frameRect(s.format, sheetFrame(s));
  const block = sheetBlockRect(m, s, f);
  return takenRects(m, s).every(
    (r) => r.x >= f.x && r.y >= f.y && r.x + r.w <= f.x + f.w && r.y + r.h <= f.y + f.h && !hit(r, block),
  );
}

function onNewSheet(m: Model, name: string, folderId: Id | null, l: Layout, ctx: CommandContext) {
  const made = sheetCreate.run(m, { name, ...(folderId && { folderId }) }, ctx);
  const bare = sheetOf(made.model, made.created?.[0] as Id);
  const tries = FORMATS.map((format) => ({ ...bare, format }));
  const s = tries.find((t) => fits(made.model, placedOn(t, l, corner(t), ctx))) ?? (tries.at(-1) as Sheet);
  return { model: made.model, sheet: placedOn(s, l, corner(s), ctx) };
}

interface PlaceParams {
  readonly drawingId: Id;
  readonly sheetId?: Id;
  readonly folderId?: Id | null;
  readonly viewIds?: readonly Id[];
}

/** Pohledy, které se nepoloží: na listu už jsou, nebo nejsou ve výběru `viewIds`. */
function skipped(m: Model, d: PieceDrawing, have: Sheet | null, viewIds?: readonly Id[]): Set<Id> {
  const own = pieceViewRows(m, d).map((r) => r.id);
  const alien = viewIds?.find((id) => !own.includes(id));
  if (alien) fail('not-found', `Pohled ${alien} k výkresu kusu nepatří`);
  const out = new Set(have?.drawings.map((x) => x.source.id));
  if (viewIds) for (const id of own) if (!viewIds.includes(id)) out.add(id);
  return out;
}

export const pieceDrawingPlace = defineCommand<PlaceParams>({
  name: 'pieceDrawing.place',
  label: 'Výkres kusu na list',
  description:
    'Umístí všechny pohledy výkresu kusu na list zarovnané: vpravo od čela boky a řezy ve stejné výšce, pod čelem ' +
    'půdorys na stejné svislici. sheetId = existující list (doplní se jen pohledy, které na něm nejsou); chybí = nový ' +
    'list nejmenšího formátu A4 až A0, kam se vejdou (složka folderId). viewIds = jen tyto pohledy (řezy a 3D). Položené ' +
    'pohledy zařadí i mezi Pohledy (jinak organizer.addView). Jednotlivě: sheet.place s kind section nebo view3d.',
  group: GROUP,
  params: S.object(
    { drawingId: S.id, sheetId: S.id, folderId: S.id, viewIds: { type: 'array', items: S.id } },
    ['drawingId'],
  ),
  examples: [{ drawingId: 'DRAWING_ID' }],
  run(model, p, ctx) {
    const d = pieceDrawingOf(model, p.drawingId);
    const have = p.sheetId ? sheetOf(model, p.sheetId) : null;
    const l = layoutPiece(model, d.id, skipped(model, d, have, p.viewIds));
    if (!l.placed.length)
      fail('invalid', have ? 'Všechny pohledy kusu už na listu jsou' : 'Výkres kusu nemá žádný pohled');
    const shown = setInViews(model, new Set(l.placed.map((x) => x.source.id)), true);
    if (have) {
      const c = freeSpot(shown, have, l);
      const sheet = placedOn(have, l, { x: c.x - l.w / 2, y: c.y + l.h / 2 }, ctx);
      return { model: putSheet(shown, sheet), created: sheet.drawings.slice(have.drawings.length).map((x) => x.id) }; // prettier-ignore
    }
    const { model: m, sheet } = onNewSheet(shown, pieceDrawingName(model, d), folderParam(model, p.folderId), l, ctx); // prettier-ignore
    return { model: putSheet(m, sheet), created: [sheet.id, ...sheet.drawings.map((x) => x.id)] };
  },
});
