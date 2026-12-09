// AI scénář Převzít nastavení (návrh šablon a pohledů 6, etapa SP4): „Převezmi ze šablony kanceláře styl Pro
// statika a typy stěn – a řekni mi, co se přepíše.“ AI si nejdřív nechá udělat přesný náhled, zjistí, kolik
// stěn změní přepsaný typ, převezme a ověří stav šablony; pak uloží vlastní styl zpět do šablony. Jen volání JSON.
import { describe, expect, it } from 'vitest';
import { room, start } from './scenario-helpers.ts';

interface Item {
  name: string;
  state: string;
  action: string | null;
  dependency: boolean;
  elements?: number;
}
interface Preview {
  parts: { key: string; mode: string; items: Item[] }[];
  counts: Record<string, number>;
  elementsChanged: number;
}
interface Status {
  templateRef: { id: string; version: number } | null;
  linked: boolean;
  newer: boolean;
  changes: { part: string; name: string; state: string }[];
  update: Record<string, string[]>;
}
interface Merge {
  project: { display: { styles: Record<string, { name: string }> }; elements: Record<string, unknown> };
  report: { counts: Record<string, number> };
  link: { id: string; name: string; version: number; items: Record<string, string> } | null;
}

const item = (p: Preview, part: string, name: string) =>
  p.parts.find((x) => x.key === part)?.items.find((i) => i.name === name);

describe('AI scénář: převzít nastavení ze šablony (SP4)', () => {
  it('navrh-sablony-pohledy / část 6: náhled, převzetí stylu a typů, stav šablony a uložení stylu zpět do šablony', () => {
    // Kancelářská šablona: vlastní styl a typ stěny s jinou značkou.
    const office = start();
    office.ai.call('style.create', { name: 'Pro statika', preset: 'project' });
    office.ai.call('wallType.setMark', { typeId: office.typeId, mark: 'Z9' });
    const packed = office.ai.call<{ project: unknown }>('template.pack');
    const file = (version: number, project: unknown) => ({
      format: 'bim-light-template',
      id: 'TPL',
      name: 'Kancelář',
      version,
      project,
    });
    const source = file(1, packed.project);

    // Projekt s místností ze stěn typu „Zdivo 300“.
    const a = start();
    room(a);
    const parts = { styles: ['Pro statika'], wallTypes: ['Zdivo 300'] };
    const pre = a.ai.call<Preview>('project.standardsPreview', { source, parts });
    expect(item(pre, 'styles', 'Pro statika')).toMatchObject({ action: 'add', state: 'new' });
    expect(item(pre, 'layerCombinations', 'Pro statika')).toMatchObject({ action: 'add', dependency: true });
    // Typy jsou ve výchozím režimu „jen nové“: typ projektu zůstane, náhled řekne, kolik stěn by přepsání změnilo.
    expect(item(pre, 'wallTypes', 'Zdivo 300')).toMatchObject({
      action: 'skip',
      state: 'differs',
      elements: 4,
    });
    expect(pre.elementsChanged).toBe(0);

    // Uživatel chce i typ: přepsat. Náhled přesně hlásí 4 stěny.
    const params = { source, parts, modes: { wallTypes: 'overwrite' } };
    const over = a.ai.call<Preview>('project.standardsPreview', params);
    expect(item(over, 'wallTypes', 'Zdivo 300')).toMatchObject({ action: 'overwrite', elements: 4 });
    expect(over.elementsChanged).toBe(4);
    a.ai.call('project.applyStandards', params);
    const done = a.ai.call<Preview>('project.standardsPreview', params);
    expect(done.counts).toMatchObject({ add: 0, overwrite: 0, rename: 0 });
    // Podruhé není co převzít – příkaz to řekne místo prázdného kroku.
    expect(a.ai.raw('project.applyStandards', params).error?.message).toMatch(/Není co převzít/);

    // Projekt si šablonu pamatuje; nová verze šablony se ohlásí jako změna, nic se nepřevezme samo.
    const status = a.ai.call<Status>('project.templateStatus', { template: source });
    expect(status).toMatchObject({ templateRef: { id: 'TPL', version: 1 }, linked: true, newer: false });
    office.ai.call('style.create', { name: 'Prezentace', preset: 'study' });
    const v2 = file(2, office.ai.call<{ project: unknown }>('template.pack').project);
    const newer = a.ai.call<Status>('project.templateStatus', { template: v2 });
    expect(newer.newer).toBe(true);
    expect(newer.changes).toContainEqual({
      part: 'styles',
      id: expect.any(String),
      name: 'Prezentace',
      state: 'new',
    });
    a.ai.call('project.applyStandards', { source: v2, parts: newer.update });

    // Obrácený směr: styl vzniklý v projektu jde do šablony (nová verze) a projekt si zapíše její stav.
    a.ai.call('style.create', { name: 'Pro TZB', preset: 'electro' });
    const merged = a.ai.call<Merge>('template.merge', { template: v2, parts: { styles: ['Pro TZB'] } });
    expect(Object.values(merged.project.display.styles).map((s) => s.name)).toContain('Pro TZB');
    expect(Object.keys(merged.project.elements)).toHaveLength(0);
    expect(merged.link).toMatchObject({ id: 'TPL', version: 3 });
    a.ai.call('project.linkTemplate', merged.link);
    const after = a.ai.call<Status>('project.templateStatus', { template: file(3, merged.project) });
    expect(after).toMatchObject({ templateRef: { version: 3 }, newer: false });
    expect(after.changes.filter((c) => c.part === 'styles')).toEqual([]);
  });
});
