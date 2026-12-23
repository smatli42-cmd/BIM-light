// Šablony přes Platform (navrh-sablony-pohledy část 4.3): složka sablony/, verze, poškozený soubor, migrace.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { SCHEMA_VERSION } from '../model/types.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';
import v62 from '../persistence/vzory/projekt-v62.json?raw';
import { parseTemplate, serializeTemplate } from './file.ts';
import { templateModel } from './strip.ts';
import { TemplateStore } from './store.ts';
import { TEMPLATE_FORMAT } from './types.ts';

const clock = () => new Date('2026-12-08T10:00:00Z');
const model = () => templateModel(createEmptyProject(sequentialIds(), 'P'));

function setup() {
  const p = new MemoryPlatform(clock);
  let n = 0;
  return { p, store: new TemplateStore(p, 'sablony', () => `TPL${++n}`) };
}

describe('navrh-sablony-pohledy / část 4.3: uložení šablon přes Platform', () => {
  it('uloží šablonu do sablony/<id>.bimtpl bezpečným zápisem a vypíše ji v seznamu', async () => {
    const { p, store } = setup();
    const t = await store.save(model(), { name: 'Kancelář 2027', description: 'firemní' });
    expect(t).toMatchObject({ id: 'TPL1', version: 1, savedAt: '2026-12-08T10:00:00.000Z' });
    expect(p.log).toContain('rename sablony/TPL1.bimtpl.tmp -> sablony/TPL1.bimtpl');
    const list = await store.list();
    expect(list).toEqual([
      expect.objectContaining({
        id: 'TPL1',
        name: 'Kancelář 2027',
        version: 1,
        schemaVersion: SCHEMA_VERSION,
      }),
    ]);
  });

  it('přepsání stejné šablony zvýší verzi a zachová id; přejmenování verzi nemění', async () => {
    const { store } = setup();
    await store.save(model(), { name: 'A' });
    const t2 = await store.save(model(), { name: 'A', replaceId: 'TPL1' });
    expect(t2).toMatchObject({ id: 'TPL1', version: 2 });
    const r = await store.rename('TPL1', 'B');
    expect(r).toMatchObject({ name: 'B', version: 2 });
    expect(await store.list()).toHaveLength(1);
  });

  it('poškozený soubor ve složce je v seznamu jako poškozený, nic se nesmaže', async () => {
    const { p, store } = setup();
    p.files.set('sablony/rozbita.bimtpl', '{nesmysl');
    p.files.set('sablony/jiny.txt', 'x');
    const list = await store.list();
    expect(list).toEqual([{ file: 'rozbita.bimtpl', broken: expect.stringMatching(/není/) }]);
    expect(p.files.has('sablony/rozbita.bimtpl')).toBe(true);
    const r = await store.read('rozbita');
    expect(r.ok).toBe(false);
  });

  it('nahrání ze souboru: neplatný soubor odmítne, starší verzi nad novější nepřepíše', async () => {
    const { store } = setup();
    const t = await store.save(model(), { name: 'A' });
    await store.save(model(), { name: 'A', replaceId: t.id });
    expect((await store.importText('{}')).ok).toBe(false);
    const older = await store.importText(serializeTemplate(t));
    expect(older.ok ? '' : older.error).toMatch(/novější/);
    const copy = serializeTemplate({ ...t, id: 'CIZI', version: 7 });
    expect((await store.importText(copy)).ok).toBe(true);
    expect((await store.list()).map((x) => ('id' in x ? x.id : ''))).toContain('CIZI');
  });

  it('nahrání nepřepíše poškozený soubor se stejným id (základ 35)', async () => {
    const { p, store } = setup();
    const t = await store.save(model(), { name: 'A' });
    p.files.set('sablony/TPL1.bimtpl', '{rozbito');
    const r = await store.importText(serializeTemplate(t));
    expect(r.ok ? '' : r.error).toMatch(/smaž/);
    expect(p.files.get('sablony/TPL1.bimtpl')).toBe('{rozbito');
  });

  it('smazání odebere soubor', async () => {
    const { p, store } = setup();
    await store.save(model(), { name: 'A' });
    await store.remove('TPL1');
    expect(p.files.size).toBe(0);
  });
});

describe('navrh-sablony-pohledy / část 4.3: starší šablona projde migracemi projektu', () => {
  it('šablona se schématem 62 se převede na aktuální a je bez chyby', () => {
    const project = JSON.parse(v62) as Record<string, unknown>;
    delete project['format'];
    const file = { format: TEMPLATE_FORMAT, id: 'OLD', name: 'Stará', version: 1, savedAt: '', project };
    const r = parseTemplate(JSON.stringify(file));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(62);
    expect(r.template.project.schemaVersion).toBe(SCHEMA_VERSION);
    expect(r.template.name).toBe('Stará');
  });
});

describe('revize 2026-12-24 / RD-10: šablona stažená z webu', () => {
  it('RD-10: soubor pojmenovaný podle šablony jde otevřít, přepsat i smazat podle id ze seznamu', async () => {
    const { p, store } = setup();
    const t = await store.save(model(), { name: 'Kancelář' });
    const text = await store.exportText(t.id);
    await store.remove(t.id);
    await p.writeTextAtomic('sablony/Kancelář.bimtpl', text);
    expect(await store.list()).toEqual([expect.objectContaining({ id: t.id, file: 'Kancelář.bimtpl' })]);
    expect(await store.read(t.id)).toMatchObject({ ok: true });
    await store.save(model(), { name: 'Kancelář', replaceId: t.id });
    expect(await store.list()).toEqual([expect.objectContaining({ version: 2, file: 'Kancelář.bimtpl' })]);
    await store.remove(t.id);
    expect(await store.list()).toEqual([]);
  });
});
