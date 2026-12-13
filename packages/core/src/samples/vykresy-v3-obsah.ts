// Recept výkresů V3 – obsah výkresu (návrh výkresových listů 3.4, 3.5, 3.7): titulní list se seznamem výkresů
// zmenšený na nejmenší formát, legenda skladeb a poznámka (text 2D kresby) na půdorysu. Jen příkazy z registru.
import type { SampleContext } from './types.ts';

export function sheetContentRecipe(c: SampleContext, archFolderId: string, planSheetId: string) {
  // Legenda skladeb (výchozí výkaz projektu) vlevo dole na půdorysu a poznámka nad razítkem.
  const legend = Object.values(c.model.schedules).find((x) => x.source === 'wall-types');
  if (legend)
    c.run('sheet.place', {
      sheetId: planSheetId,
      source: { kind: 'schedule', id: legend.id },
      at: { x: 260, y: 140 },
    });
  c.run('draft.create', {
    sheetId: planSheetId,
    shape: { kind: 'text', at: { x: 232, y: 76 }, text: 'Rozměry ověřit na stavbě.', height: 2.5 },
  });
  // Titulní list: nečíslovaný, první ve složce, seznam výkresů u razítka; pak Nejmenší formát.
  const [titleId] = c.run('sheet.create', {
    folderId: archFolderId,
    name: 'Titulní list',
    format: { key: 'A1', landscape: true },
  });
  c.run('sheet.update', { sheetId: titleId, unnumbered: true });
  c.run('sheet.move', { sheetId: titleId, folderId: archFolderId, index: 0 });
  const [listId] = c.run('schedule.create', { source: 'sheets', name: 'Seznam výkresů' });
  c.run('sheet.place', {
    sheetId: titleId,
    source: { kind: 'schedule', id: listId },
    at: { x: 760, y: 140 },
  });
  c.run('sheet.fitFormat', { sheetId: titleId });
}
