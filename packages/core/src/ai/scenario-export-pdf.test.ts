// AI scénář Export výkresů do PDF (zadání 2026-12-22, bod 9): „Vyexportuj mi složku D.1.1, každý výkres zvlášť
// a černobíle.“ AI najde složku v seznamu výkresů a jedním příkazem se stejnými volbami jako okno dostane soubory;
// bajty sestaví hostitel (packages/mcp/src/pdf-export).
import { describe, expect, it } from 'vitest';
import { start } from './scenario-helpers.ts';

interface Plan {
  title: string;
  colors: string;
  layers: boolean;
  files: { name: string; sheetIds: string[]; sheets: string[] }[];
}

function project() {
  const c = start();
  const [folderId] = c.ai.call<string[]>('sheetFolder.create', { preset: 'architektura' });
  const make = (name: string, folder: string | null) =>
    c.ai.call<string[]>('sheet.create', { name, folderId: folder })[0] ?? '';
  const loose = make('Situace', null);
  const [plan, cut] = [make('Půdorys 1.NP', folderId ?? null), make('Řez A', folderId ?? null)];
  return { c, folderId, loose, plan, cut };
}

describe('AI scénář: export PDF', () => {
  it('export PDF 9: složka každý výkres zvlášť a černobíle, názvy z čísla a názvu výkresu', () => {
    const { c, folderId, plan, cut } = project();
    const list = c.ai.call<{ folders: { id: string; prefix: string }[] }>('sheet.list');
    expect(list.folders.find((f) => f.prefix === 'D.1.1')?.id).toBe(folderId);
    const r = c.ai.call<Plan>('sheet.exportPdf', { folderId, files: 'each', colors: 'mono' });
    expect(r.files.map((f) => f.name)).toEqual(['D.1.1.01 Půdorys 1.NP.pdf', 'D.1.1.02 Řez A.pdf']);
    expect(r.files.map((f) => f.sheetIds)).toEqual([[plan], [cut]]);
    expect(r).toMatchObject({ colors: 'mono', layers: true });
  });

  it('export PDF 9: bez výběru všechny výkresy v jednom souboru v pořadí Organizátoru', () => {
    const { c, loose, plan, cut } = project();
    const r = c.ai.call<Plan>('sheet.exportPdf', {});
    expect(r.files).toHaveLength(1);
    expect(r.files[0]?.sheetIds).toEqual([plan, cut, loose]);
    expect(r).toMatchObject({ colors: 'color', layers: true });
    expect(c.ai.call<Plan>('sheet.exportPdf', { folderId: 'none' }).files[0]?.sheetIds).toEqual([loose]);
  });

  it('export PDF 9: neznámý výkres a prázdný výběr vrátí srozumitelnou chybu', () => {
    const { c } = project();
    expect(() => c.ai.call('sheet.exportPdf', { sheetIds: ['neni'] })).toThrow(/neexistuje/);
    expect(() => c.ai.call('sheet.exportPdf', { sheetIds: [] })).toThrow(/Není co exportovat/);
  });
});
