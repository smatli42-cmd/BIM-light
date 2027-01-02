// Dotazy výkresů (návrh výkresových listů 3.9, V2): seznam složek a výkresů s čísly a kresbami výkresu.
import type { Model } from '../model/types.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { sheetName, sheetFieldValue } from '../sheet/fields.ts';
import { orderedFolders, sheetNumber, sheetsInFolder } from '../sheet/folders.ts';
import { formatLabel, paperSize, sheetFrame } from '../sheet/formats.ts';
import { composeSheet } from '../sheet/compose.ts';
import { drawingRect } from '../sheet/layout.ts';
import { SOURCE_KIND_LABEL, sourceBox, sourceInfo } from '../sheet/source.ts';
import type { Sheet } from '../sheet/types.ts';
import { titleHidden, titleTemplate } from '../sheet/title.ts';
import { smallestFormat } from '../sheet/fit-format.ts';
import { sheetOverflow } from '../sheet/overflow.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';
import type { DraftItem } from '../drafting/types.ts';
import { organizerViews } from '../sheet/views.ts';
import { sheetsBySource, placedKey } from '../sheet/placed.ts';
import { viewFolderOf } from '../view-folder/folders.ts';
import type { ViewRef } from '../view-folder/types.ts';
import { exactDrawings } from '../view-3d-drawing/source.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

const sheetRow = (m: Model, s: Sheet) => ({
  id: s.id,
  number: sheetNumber(m, s),
  autoNumber: s.number === undefined,
  name: sheetName(m, s),
  format: formatLabel(s.format),
  scale: sheetFieldValue(m, s, 'sheetScale'),
  drawings: s.drawings.length,
});

export const sheetList = defineQuery<Record<string, never>, unknown>({
  name: 'sheet.list',
  label: 'Výkresy',
  description:
    'Vrátí složky výkresů v pořadí (id, název, předpona, stupeň) s jejich výkresy (id, číslo, název, formát, ' +
    'měřítko do razítka, počet kreseb), výkresy bez složky a views = sloupec Pohledy Organizátoru (druh, id, ' +
    'název, měřítko; piece = výkres kusu, ke kterému pohled patří, a krátký název; folder = složka pohledů; sheets = čísla výkresů, na ' +
    'kterých je, prázdné = bez výkresu). Zápis: sheetFolder.create, sheet.create, sheet.place, organizer.addView.',
  group: 'Výkresy',
  params: S.object({}, []),
  run: (m) => ({
    folders: orderedFolders(m).map((f) => ({
      id: f.id,
      name: f.name,
      prefix: f.prefix,
      stage: f.stage ?? null,
      sheets: sheetsInFolder(m, f.id).map((s) => sheetRow(m, s)),
    })),
    unfiled: sheetsInFolder(m, null).map((s) => sheetRow(m, s)),
    views: organizerViews(m).map((v) => ({
      ...v,
      folder: viewFolderOf(m, v as ViewRef)?.name ?? null,
      sheets: (sheetsBySource(m).get(placedKey(v)) ?? []).map((x) => x.label),
    })),
  }),
});

function sheetContent(m: Model, sheetId: Id) {
  const s = m.sheets[sheetId] ?? fail('not-found', `Výkres ${sheetId} neexistuje`);
  const field = (k: string) => sheetFieldValue(m, s, k);
  const composed = composeSheet(m, s.id);
  return {
    id: s.id,
    number: sheetNumber(m, s),
    name: sheetName(m, s),
    format: formatLabel(s.format),
    paper: paperSize(s.format),
    frame: sheetFrame(s),
    data: Object.fromEntries(
      ['drawnBy', 'checkedBy', 'issueDate', 'revision', 'status'].map((k) => [k, field(k)]),
    ),
    titleTemplate: s.titleTemplate ?? null,
    drawings: s.drawings.map((d, i) => {
      const info = sourceInfo(m, d.source);
      const t = composed?.drawings[i]?.title;
      return {
        id: d.id,
        source: { ...d.source, label: SOURCE_KIND_LABEL[d.source.kind], name: info?.name ?? null },
        scale: info?.scale ?? null,
        missing: !info,
        at: d.at,
        rotation: d.rotation ?? 0,
        rect: drawingRect(m, d),
        title: d.title ?? null,
        titleTemplate: titleTemplate(m, s, d),
        titleText: t?.text ?? null,
        titleRect: t?.rect ?? null,
        titlePos: d.titlePos ?? null,
        showTitle: !titleHidden(m, d),
        crop: d.crop ?? null,
        box: sourceBox(m, d.source),
      };
    }),
    texts: paperDrafts(m, 'sheet', s.id).map((d) => ({ id: d.id, kind: d.shape.kind, ...draftText(d) })),
    smallestFormat: smallestFormat(m, s.id),
    overflow: sheetOverflow(m, s.id),
  };
}

export const sheetDrawings = defineQuery<{ sheetId: string }, unknown>({
  name: 'sheet.drawings',
  label: 'Kresby výkresu',
  description:
    'Vrátí výkres (číslo, název, formát a rozměr papíru v mm, rámeček frame – sheet.setFrame, údaje výkresu) a jeho kresby: id, pohled (druh, ' +
    'id, název, měřítko; missing = pohled zmizel), střed at a obdélník na papíře (mm od levého dolního rohu), titulek ' +
    '(title = přepis kresby, titleTemplate = platný vzor, titleText = vypsaný řádek, titleRect, titlePos, ' +
    'showTitle; vzor výkresu titleTemplate), ořez crop a celý rozsah pohledu box (mm pohledu; sheet.cropDrawing). ' +
    'texts = 2D kresba výkresu (draft.create › sheetId), smallestFormat = formát pro sheet.fitFormat, ' +
    'overflow = kresby mimo rámeček (frame) nebo pod razítkem (block); dovnitř je posune sheet.moveIntoFrame.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id }, ['sheetId']),
  run: (m, p) => exactDrawings(() => sheetContent(m, p.sheetId)),
});

const draftText = (d: DraftItem) =>
  d.shape.kind === 'text' || d.shape.kind === 'label' ? { text: d.shape.text } : {};
