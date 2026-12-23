// Ukázka exportu do PDF (?ukazka=export-pdf): dům s podkrovím s výkresy všech druhů – půdorysy, řezy, pohledy, 3D,
// elektro a výpisy – ve dvou složkách a na různých formátech, na výšku i na šířku.
import type { Id } from '../ids/index.ts';
import { at } from './loft-house-plan.ts';
import { VIEW_3D_ON_SHEET_SCENE } from './scenes-3d-na-vykrese.ts';
import type { Sample, SampleContext } from './types.ts';

const byName = (items: Readonly<Record<Id, { id: Id; name: string }>>, name: string): Id =>
  Object.values(items).find((x) => x.name === name)?.id ?? '';

function listsSheet(c: SampleContext, folderId: Id) {
  const format = { key: 'A3', landscape: false };
  const [sheetId] = c.run('sheet.create', { folderId, name: 'Výpisy', format });
  const place = (name: string, y: number) =>
    c.run('sheet.place', {
      sheetId,
      source: { kind: 'schedule', id: byName(c.model.schedules, name) },
      at: at(155, y),
    });
  place('Výpis nábytku', 295);
  place('Zařizovací předměty', 150);
  c.run('draft.create', {
    sheetId,
    shape: { kind: 'text', at: at(25, 90), text: 'Žluťoučký kůň: míry ověř na stavbě.' },
  });
}

function electroSheet(c: SampleContext, folderId: Id) {
  const format = { key: 'A2', landscape: true };
  const [sheetId] = c.run('sheet.create', { folderId, name: 'Elektro 1.NP', format });
  const source = { kind: 'view', id: byName(c.model.views, 'Elektro 1.NP') };
  c.run('sheet.place', { sheetId, source, at: at(290, 235) });
}

export const EXPORT_PDF_SCENE: Sample = {
  key: 'export-pdf',
  title: 'Export do PDF – výkresy domu s vrstvami, ve skutečné velikosti',
  kind: 'scena',
  date: '2026-12-23',
  description:
    'Dům s podkrovím a pět výkresů ve dvou složkách: půdorysy a řezy (A1), pohledy, 3D pohledy, výpisy na výšku ' +
    'a elektro. Zkus: Soubor › Exportovat PDF… › Exportovat. V Acrobatu otevři panel Vrstvy a vypni třeba Nábytek ' +
    'nebo Kóty, vyhledej text „obývací“ a změř stěnu. Totéž je v Obsahu › Export, v Organizátoru a na otevřeném ' +
    'výkresu (Exportovat PDF… vlevo).',
  build(c) {
    VIEW_3D_ON_SHEET_SCENE.build(c);
    listsSheet(c, Object.values(c.model.sheetFolders)[0]?.id ?? '');
    const [electro = ''] = c.run('sheetFolder.create', { name: 'Elektroinstalace', prefix: 'D.1.4' });
    electroSheet(c, electro);
  },
};
