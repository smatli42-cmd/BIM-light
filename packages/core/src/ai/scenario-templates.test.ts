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
});
