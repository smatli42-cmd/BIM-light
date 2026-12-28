// AI scénář šablon projektu (návrh šablon a pohledů 6, etapa SP3): „Udělej styl Pro statika, nakresli místnost
// a ulož projekt jako šablonu bez prvků“ – AI sestaví šablonu dotazem template.pack, soubor ověří template.inspect
// (jako ho zapíše most nebo aplikace) a v jiném projektu zjistí, co šablona nese. Jen volání JSON.
import { describe, expect, it } from 'vitest';
import { room, start } from './scenario-helpers.ts';

interface Packed {
  project: { schemaVersion: number; elements: Record<string, unknown>; storeys: Record<string, unknown> };
  summary: { styles: string[]; storeys: string[]; elements: number; types: number };
}
interface Inspected {
  id: string;
  name: string;
  version: number;
  migratedFrom: number | null;
  summary: Packed['summary'];
}

describe('AI scénář: šablona projektu (SP3)', () => {
  it('navrh-sablony-pohledy / část 6: vlastní styl do šablony bez prvků, šablona se ověří v jiném projektu', () => {
    const a = start();
    a.ai.call('style.create', { name: 'Pro statika', preset: 'project' });
    room(a);

    const packed = a.ai.call<Packed>('template.pack');
    expect(packed.summary.styles).toContain('Pro statika');
    expect(packed.summary.elements).toBe(0);
    expect(Object.keys(packed.project.elements)).toHaveLength(0);
    // Volba „včetně prvků“ stěny ponechá.
    const all = a.ai.call<Packed>('template.pack', { parts: { elements: true } });
    expect(Object.keys(all.project.elements)).toHaveLength(4);

    // Soubor šablony, jak ho zapíše most (template_saveAs) nebo aplikace (Uložit jako šablonu).
    const file = {
      format: 'bim-light-template',
      id: 'TPL',
      name: 'Kancelář',
      version: 2,
      project: packed.project,
    };
    const b = start();
    const info = b.ai.call<Inspected>('template.inspect', { template: file });
    expect(info).toMatchObject({ id: 'TPL', name: 'Kancelář', version: 2, migratedFrom: null });
    expect(info.summary.styles).toEqual(packed.summary.styles);

    // Poškozená šablona = chyba s důvodem, model se nemění.
    const bad = b.ai.raw('template.inspect', {
      template: { ...file, project: { ...packed.project, storeys: 3 } },
    });
    expect(bad.error?.message).toMatch(/poškozen/);
  });

  it('pokyn uživatele 2026-12-28 / šablona nese všechno: „Ulož kancelář jako šablonu i s výkresy a převezmi z ní značku a razítko“', () => {
    const a = start();
    const [category] = a.ai.call<string[]>('symbolCategory.create', { name: 'Kotvení', kind: 'paper' });
    const symbol = { purpose: 'symbol', name: 'Kotva', units: 'paper', category };
    const [blockId] = a.ai.call<string[]>('block.create', symbol);
    a.ai.call('draft.create', {
      blockId,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 20, y: 0 } },
    });
    const [titleBlockId] = a.ai.call<string[]>('titleBlock.create', { name: 'Ateliér' });
    const [sheetId] = a.ai.call<string[]>('sheet.create', { name: 'Půdorys 1.NP' });
    a.ai.call('sheet.update', { sheetId, titleBlockId });
    a.ai.call('project.setInfo', { values: { officeName: 'Ateliér Vzor', clientName: 'Rodina Vzorova' } });

    const packed = a.ai.call<Packed & { summary: { symbols: number; titleBlocks: number; sheets: number } }>(
      'template.pack',
      { parts: { sheets: true } },
    );
    expect(packed.summary).toMatchObject({ symbols: 1, titleBlocks: 1, sheets: 1 });
    expect(JSON.stringify(packed.project)).not.toContain('Rodina Vzorova');

    const template = { format: 'bim-light-template', id: 'TPL', name: 'Ateliér', version: 1 };
    const source = { ...template, project: packed.project };
    const b = start();
    b.ai.call('project.applyStandards', { source, parts: { blocks: ['Kotva'], titleBlocks: true } });
    const blocks = b.ai.call<{ blocks: { name: string; drafts: number }[] }>('block.list');
    expect(blocks.blocks).toContainEqual(expect.objectContaining({ name: 'Kotva' }));
    const stamps = JSON.stringify(b.ai.call('titleBlock.list'));
    expect(stamps).toContain('Ateliér');
  });
});
