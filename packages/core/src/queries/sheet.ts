// Dotazy výkresů (návrh výkresových listů 3.9, V2): seznam složek a výkresů s čísly a kresbami výkresu.
import type { Model } from '../model/types.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { sheetName, sheetFieldValue } from '../sheet/fields.ts';
import { orderedFolders, sheetNumber, sheetsInFolder } from '../sheet/folders.ts';
import { formatLabel, paperSize } from '../sheet/formats.ts';
import { drawingRect } from '../sheet/layout.ts';
import { SOURCE_KIND_LABEL, sourceBox, sourceInfo } from '../sheet/source.ts';
import type { Sheet } from '../sheet/types.ts';
import { organizerViews } from '../sheet/views.ts';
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
    'název, měřítko). Zápis: sheetFolder.create, sheet.create, sheet.place, organizer.addView.',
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
    views: organizerViews(m),
  }),
});

export const sheetDrawings = defineQuery<{ sheetId: string }, unknown>({
  name: 'sheet.drawings',
  label: 'Kresby výkresu',
  description:
    'Vrátí výkres (číslo, název, formát a rozměr papíru v mm, údaje výkresu) a jeho kresby: id, pohled (druh, ' +
    'id, název, měřítko; missing = pohled zmizel), střed at a obdélník na papíře (mm od levého dolního rohu), titulek ' +
    '(showTitle), ořez crop a celý rozsah pohledu box (mm pohledu; sheet.cropDrawing).',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id }, ['sheetId']),
  run(m, p) {
    const s = m.sheets[p.sheetId] ?? fail('not-found', `Výkres ${p.sheetId} neexistuje`);
    const field = (k: string) => sheetFieldValue(m, s, k);
    return {
      id: s.id,
      number: sheetNumber(m, s),
      name: sheetName(m, s),
      format: formatLabel(s.format),
      paper: paperSize(s.format),
      data: Object.fromEntries(
        ['drawnBy', 'checkedBy', 'issueDate', 'revision', 'status'].map((k) => [k, field(k)]),
      ),
      drawings: s.drawings.map((d) => {
        const info = sourceInfo(m, d.source);
        return {
          id: d.id,
          source: { ...d.source, label: SOURCE_KIND_LABEL[d.source.kind], name: info?.name ?? null },
          scale: info?.scale ?? null,
          missing: !info,
          at: d.at,
          rect: drawingRect(m, d),
          title: d.title ?? null,
          showTitle: d.showTitle !== false,
          crop: d.crop ?? null,
          box: sourceBox(m, d.source),
        };
      }),
    };
  },
});
