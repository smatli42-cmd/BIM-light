// Export PDF 1 (akceptační list, docs/STAV-vykresy.md): výběr výkresů v pořadí Organizátoru a názvy souborů.
import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fileName, orderedSheets, pdfExportPlan } from './export-plan.ts';

describe('export PDF 1: plán exportu', () => {
  let m: Model;
  beforeAll(() => {
    m = buildSample(findSample('vykresy')!, sequentialIds());
  });
  const folder = (name: string) => Object.values(m.sheetFolders).find((f) => f.name === name)!;

  it('všechny výkresy jsou v jednom souboru v pořadí Organizátoru, s vrstvami a barevně', () => {
    const plan = pdfExportPlan(m, {});
    expect(plan).toMatchObject({ title: 'Rodinný dům U Lip', layers: true, colors: 'color' });
    expect(plan.files).toEqual([
      { name: 'Rodinný dům U Lip – výkresy.pdf', sheetIds: orderedSheets(m).map((s) => s.id) },
    ]);
  });

  it('jeden výkres má v názvu číslo a název výkresu, složka název projektu a složky', () => {
    const one = orderedSheets(m).find((s) => s.folderId === folder('Atypy').id)!;
    expect(pdfExportPlan(m, { sheetIds: [one.id] }).files.map((f) => f.name)).toEqual([
      'AT.01 1.01 Šatna – rozvinutý pohled.pdf',
    ]);
    const atypes = pdfExportPlan(m, { folderId: folder('Atypy').id }).files;
    expect(atypes.map((f) => [f.name, f.sheetIds.length])).toEqual([['Rodinný dům U Lip – AT Atypy.pdf', 2]]);
  });

  it('každý zvlášť = soubor na výkres, stejné názvy se rozliší', () => {
    const files = pdfExportPlan(m, { files: 'each' }).files;
    expect(files).toHaveLength(orderedSheets(m).length);
    const [a, b] = orderedSheets(m).filter((s) => s.folderId === folder('Atypy').id);
    const twin = { name: 'Stejný', number: 'X' };
    const same = { ...m, sheets: { ...m.sheets, [a!.id]: { ...a!, ...twin }, [b!.id]: { ...b!, ...twin } } };
    const plan = pdfExportPlan(same, { sheetIds: [b!.id, a!.id], files: 'each' });
    expect(plan.files).toEqual([
      { name: 'X Stejný.pdf', sheetIds: [a!.id] },
      { name: 'X Stejný (2).pdf', sheetIds: [b!.id] },
    ]);
  });

  it('prázdný výběr nemá soubor a název neobsahuje znaky zakázané ve Windows', () => {
    expect(pdfExportPlan(m, { sheetIds: [] }).files).toEqual([]);
    expect(fileName('Řez A/B: "sklep" 1.PP. ')).toBe('Řez A-B- -sklep- 1.PP');
    expect(fileName('…')).toBe('…');
    expect(fileName(' . ')).toBe('Výkres');
  });

  it('rozlišený název se nesrazí s výkresem, který se tak už jmenuje (revize 2026-12-24 RV-3)', () => {
    const sheets = orderedSheets(m).slice(0, 3);
    const names = ['Stejný', 'Stejný', 'Stejný (2)'];
    const same = {
      ...m,
      sheets: Object.fromEntries(sheets.map((s, i) => [s.id, { ...s, name: names[i]!, number: 'X' }])),
    };
    const files = pdfExportPlan(same, { files: 'each' }).files.map((f) => f.name.toLowerCase());
    expect(files).toHaveLength(3);
    expect(new Set(files).size).toBe(3);
  });
});
