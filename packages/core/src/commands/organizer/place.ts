// Vybrané řádky Obsahu na jeden výkres (navrh-obsah OB4): pohledy jednoho kusu zarovnané k sobě, ostatní na volná
// místa; nový výkres dostane formát, na který se vejdou. Co na výkresu už je, zůstane, jak je. Jeden krok Zpět.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { crowded } from '../../sheet/layout.ts';
import { placedKey } from '../../sheet/placed.ts';
import { SHEET_SOURCE_KINDS, type SheetFormat, type SheetSourceKind } from '../../sheet/types.ts';
import { pieceOfView } from '../../view-folder/folders.ts';
import type { ViewRef } from '../../view-folder/types.ts';
import { pieceDrawingPlace } from '../piece-drawing/place.ts';
import { S } from '../schema.ts';
import { folderParam, putSheet, sheetOf } from '../sheet/common.ts';
import { saveStorey, sheetPlace } from '../sheet/place.ts';
import { newSheet } from '../sheet/sheet.ts';
import { markInViews } from '../sheet/views.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { GROUP, refsSchema, unique, type RowRef } from './refs.ts';

type PlaceRef = RowRef<SheetSourceKind | 'storey'>;
type Source = RowRef<SheetSourceKind>;
interface Placed {
  readonly model: Model;
  readonly created: readonly Id[];
}

/** Kresby, které na výkres půjdou: podlaží uložené jako pohled, řez, výkres místnosti a 3D zařazené do Pohledů. */
function prepare(model: Model, refs: readonly PlaceRef[], ctx: CommandContext) {
  let m = model;
  const saved: Id[] = [];
  const sources = refs.map((r): Source => {
    if (r.kind === 'storey') {
      const one = saveStorey(m, r.id, ctx);
      m = one.model;
      saved.push(one.source.id);
      return { kind: 'view', id: one.source.id };
    }
    if (r.kind !== 'view' && r.kind !== 'schedule') m = markInViews(m, r.kind, r.id, true);
    return { kind: r.kind, id: r.id };
  });
  return { model: m, sources, saved };
}

const pieceOf = (m: Model, s: Source): Id | undefined =>
  s.kind === 'schedule' ? undefined : pieceOfView(m, s as ViewRef);

/** Položí kresby na výkres; pohledy kusu najednou na místě prvního z nich. */
function putAll(model: Model, sheetId: Id, sources: readonly Source[], ctx: CommandContext): Placed {
  const done = new Set<Id>();
  let m = model;
  const created: Id[] = [];
  for (const source of sources) {
    const piece = pieceOf(m, source);
    if (piece && done.has(piece)) continue;
    const viewIds = sources.filter((x) => pieceOf(m, x) === piece).map((x) => x.id);
    // Jediný pohled kusu není k čemu zarovnat, položí se jako každý jiný.
    const drawingId = viewIds.length > 1 ? piece : undefined;
    const r = drawingId
      ? pieceDrawingPlace.run(m, { drawingId, sheetId, viewIds }, ctx)
      : sheetPlace.run(m, { sheetId, source }, ctx);
    if (drawingId) done.add(drawingId);
    m = r.model;
    created.push(...(r.created ?? []));
  }
  return { model: m, created };
}

const tight = (x: Placed, sheetId: Id) => crowded(x.model, sheetOf(x.model, sheetId), new Set(x.created));

const CROWDED = 'Na výkresu není dost místa, kresby se překrývají nebo přesahují okraj.';

/** Od výchozího A3 nahoru: první formát, na který se kresby vejdou vedle sebe. */
const FORMATS: readonly SheetFormat[] = (['A3', 'A2', 'A1', 'A0'] as const).map((key) => ({
  key,
  landscape: true,
}));

function onNewSheet(m: Model, folderId: Id | null, sources: readonly Source[], ctx: CommandContext) {
  const pieces = new Set(sources.map((x) => pieceOf(m, x)));
  const [drawingId] = pieces;
  // Jen pohledy jednoho kusu: list se jmenuje po kusu a formát volí výkres kusu.
  if (drawingId && pieces.size === 1 && sources.length > 1)
    return pieceDrawingPlace.run(m, { drawingId, folderId, viewIds: sources.map((x) => x.id) }, ctx);
  const id = ctx.newId();
  const on = (format: SheetFormat) =>
    putAll(putSheet(m, newSheet(m, id, folderId, format)), id, sources, ctx);
  const first = on(FORMATS[0] as SheetFormat);
  let best = first;
  for (const f of FORMATS.slice(1)) {
    if (!tight(best, id)) break;
    best = on(f);
  }
  // Jediná kresba, která se nevejde ani na A0 (dlouhý výkaz), zůstane na A3.
  if (sources.length === 1 && tight(best, id)) best = first;
  return {
    ...{ model: best.model, created: [id, ...best.created] },
    ...(tight(best, id) && { notes: [CROWDED] }),
  };
}

export const organizerPlaceViews = defineCommand<{
  sources: PlaceRef[];
  sheetId?: Id;
  folderId?: Id | null;
}>({
  name: 'organizer.placeViews',
  label: 'Umístit vybrané na výkres',
  description:
    'Umístí víc pohledů, míst z Projektu a výkazů na jeden výkres (jako sheet.place pro každý): sheetId = ' +
    'existující výkres (co na něm už je, se vynechá), bez něj nový ve složce výkresů folderId, formát od A3 ' +
    'po A0 (první, na který se kresby vejdou). Pohledy výkresu kusu jdou zarovnané k sobě (pieceDrawing.place). Podlaží se uloží ' +
    'jako pohled; řez, výkres místnosti a 3D se zařadí i mezi Pohledy. První vrácené id u nového výkresu je výkres. Jeden krok Zpět.',
  group: GROUP,
  params: S.object(
    {
      sources: refsSchema([...SHEET_SOURCE_KINDS, 'storey'], 'co umístit, v pořadí kladení'),
      sheetId: S.id,
      folderId: S.id,
    },
    ['sources'],
  ),
  examples: [
    { sheetId: 'SHEET_ID', sources: [{ kind: 'view', id: 'VIEW_ID' }, { kind: 'section', id: 'SECTION_ID' }] }, // prettier-ignore
    { folderId: 'FOLDER_ID', sources: [{ kind: 'storey', id: 'STOREY_ID' }] },
  ],
  run(model, p, ctx) {
    const sheet = p.sheetId ? sheetOf(model, p.sheetId) : null;
    const have = new Set(sheet?.drawings.map((d) => placedKey(d.source)));
    const refs = unique(p.sources).filter((r) => !have.has(`${r.kind}:${r.id}`));
    if (!refs.length) fail('invalid', 'Všechno vybrané už na tomto výkresu je');
    const { model: m, sources, saved } = prepare(model, refs, ctx);
    if (!sheet) {
      const made = onNewSheet(m, folderParam(m, p.folderId), sources, ctx);
      return { ...made, created: [...(made.created ?? []), ...saved] };
    }
    const r = putAll(m, sheet.id, sources, ctx);
    return {
      model: r.model,
      created: [...r.created, ...saved],
      ...(tight(r, sheet.id) && { notes: [CROWDED] }),
    };
  },
});
