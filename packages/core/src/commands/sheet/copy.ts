// Kopie výkresu a přesun kresby na jiný výkres (návrhy 12-30, A2). Kresby jsou odkazy na pohledy, takže se kopíruje
// jen list: model, pohledy ani původní výkres se nemění. Jeden krok Zpět.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { sheetName } from '../../sheet/fields.ts';
import { nextOrder, sheetsInFolder } from '../../sheet/folders.ts';
import { overflowNotes } from '../../sheet/overflow.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { SOURCE_KIND_LABEL } from '../../sheet/source.ts';
import type { Sheet, SheetDrawing } from '../../sheet/types.ts';
import { symbolsOf } from '../../symbol/draw.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { folderParam, putSheet, sheetOf } from './common.ts';
import { drawingOf } from './place.ts';
import { newSheet } from './sheet.ts';

/** „Půdorys (kopie)“; je-li zabraný, „Půdorys (kopie 2)“… */
function copyName(m: Model, sheet: Sheet): string {
  const base = sheetName(m, sheet).replace(/ \(kopie(?: \d+)?\)$/, '');
  const taken = new Set(Object.values(m.sheets).map((x) => sheetName(m, x)));
  for (let i = 1; ; i++) {
    const name = `${base} (kopie${i > 1 ? ` ${i}` : ''})`;
    if (!taken.has(name)) return name;
  }
}

/** Kresby kopie: nová id; výkaz rozložený na části má v kopii vlastní návaznost (`set`). */
function copyDrawings(sheet: Sheet, ctx: CommandContext): SheetDrawing[] {
  const sets = new Map<Id | undefined, Id>();
  const setOf = (old: Id | undefined): Id => {
    const id = sets.get(old) ?? ctx.newId();
    sets.set(old, id);
    return id;
  };
  return sheet.drawings.map((d) => {
    const { layout } = d.source;
    const source = layout?.area ? { ...d.source, layout: { ...layout, set: setOf(layout.set) } } : d.source;
    return { ...d, id: ctx.newId(), source };
  });
}

/** Texty, 2D kresba a značky listu `from` zkopírované na list `to`. */
function copyPaper(m: Model, from: Id, to: Id, ctx: CommandContext): Model {
  const owner = { kind: 'sheet', sheetId: to } as const;
  const drafts = { ...m.drafts };
  for (const d of paperDrafts(m, 'sheet', from)) {
    const id = ctx.newId();
    drafts[id] = { ...d, id, owner };
  }
  const symbols = { ...m.symbols };
  for (const x of symbolsOf(m, { kind: 'sheet', sheetId: from })) {
    const id = ctx.newId();
    symbols[id] = { ...x, id, owner };
  }
  return { ...m, drafts, symbols };
}

export const sheetDuplicate = defineCommand<{ sheetId: Id }>({
  name: 'sheet.duplicate',
  label: 'Duplikovat výkres',
  description:
    'Založí kopii výkresu „<název> (kopie)“ na konci stejné složky s dalším volným číslem: stejný formát, razítko, údaje, ' +
    'kresby s polohou, ořezem a titulky, texty i 2D kresba. Kresby ukazují na tytéž pohledy; model ani původní výkres ' +
    'se nezmění. První vrácené id je nový výkres, další jeho kresby ve stejném pořadí. Jeden krok Zpět.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id }, ['sheetId']),
  examples: [{ sheetId: 'SHEET_ID' }],
  run(model, p, ctx) {
    const from = sheetOf(model, p.sheetId);
    // Ručně zapsané číslo patří původnímu výkresu, kopie se čísluje sama.
    const { number: _number, ...rest } = from;
    const sheet: Sheet = {
      ...rest,
      id: ctx.newId(),
      name: copyName(model, from),
      order: nextOrder(sheetsInFolder(model, from.folderId)),
      drawings: copyDrawings(from, ctx),
    };
    const m = copyPaper(putSheet(model, sheet), from.id, sheet.id, ctx);
    return { model: m, created: [sheet.id, ...sheet.drawings.map((d) => d.id)] };
  },
});

/** Je na výkresu tatáž kresba? U rozloženého výkazu se počítá část, ne celý výkaz. */
const same = (a: SheetDrawing, b: SheetDrawing): boolean =>
  a.source.kind === b.source.kind &&
  a.source.id === b.source.id &&
  a.source.layout?.set === b.source.layout?.set &&
  a.source.layout?.page === b.source.layout?.page;

/** Nový list se stejným razítkem, rámečkem a vzorem titulků, ať kresba neskončí pod jiným razítkem. */
const likeSheet = (sheet: Sheet, { titleBlockId, frame, titleTemplate }: Sheet): Sheet => ({
  ...{ ...sheet, titleBlockId },
  ...(frame && { frame }),
  ...(titleTemplate !== undefined && { titleTemplate }),
});

type Transfer = { sheetId: Id; drawingId: Id; toSheetId?: Id; folderId?: Id | null };

export const sheetTransferDrawing = defineCommand<Transfer>({
  name: 'sheet.transferDrawing',
  label: 'Přesunout kresbu na výkres',
  description:
    'Přesune kresbu z výkresu sheetId na výkres toSheetId: poloha na papíře (mm od levého dolního rohu), ořez, otočení ' +
    'i titulek zůstanou. Bez toSheetId založí nový výkres téhož formátu a razítka na konci složky folderId (bez ní bez složky) a vrátí ' +
    'jeho id. Přečnívá-li na menším listu rámeček nebo razítko, přesune se a vrátí upozornění. Jeden krok Zpět.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, drawingId: S.id, toSheetId: S.id, folderId: S.id }, [
    'sheetId',
    'drawingId',
  ]),
  examples: [
    { sheetId: 'SHEET_ID', drawingId: 'DRAWING_ID', toSheetId: 'OTHER_SHEET_ID' },
    { sheetId: 'SHEET_ID', drawingId: 'DRAWING_ID', folderId: 'FOLDER_ID' },
  ],
  run(model, p, ctx) {
    const from = sheetOf(model, p.sheetId);
    const d = drawingOf(from, p.drawingId);
    if (p.toSheetId && p.folderId)
      fail('invalid', 'Zadej buď výkres toSheetId, nebo složku folderId nového výkresu');
    const to = p.toSheetId
      ? sheetOf(model, p.toSheetId)
      : likeSheet(newSheet(model, ctx.newId(), folderParam(model, p.folderId), from.format), from);
    if (from.id === to.id) fail('invalid', 'Kresba už na tomto výkrese je – vyber jiný');
    if (to.drawings.some((x) => same(x, d)))
      fail('invalid', `${SOURCE_KIND_LABEL[d.source.kind]} už na cílovém výkrese je`);
    const left = putSheet(model, { ...from, drawings: from.drawings.filter((x) => x.id !== d.id) });
    const m = putSheet(left, { ...to, drawings: [...to.drawings, d] });
    const notes = overflowNotes(m, to.id, d.id);
    return { model: m, ...(!p.toSheetId && { created: [to.id] }), ...(notes.length && { notes }) };
  },
});

export const SHEET_COPY_COMMANDS = [sheetDuplicate, sheetTransferDrawing] as const;
