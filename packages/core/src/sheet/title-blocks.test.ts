// Výkresy V3 – razítko (návrh výkresových listů 3.6, STAV-vykresy V3 body 1–6): vestavěné Razítko CZ a CZ –
// studie, duplikát jako 2D kresba, vlastní razítko s poli, logo kanceláře. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { composeSheet } from './compose.ts';
import { fieldCatalog, fillFields, keysToLabels, labelsToKeys } from './field-text.ts';
import { TITLE_BLOCK_STUDY } from './title-block.ts';

const T = 'navrh-vykresove-listy';
const LOGO = 'data:image/png;base64,iVBORw0KGgo=';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  run('project.setInfo', {
    values: { projectName: 'Dům Vzor', officeName: 'Ateliér Vzor', stage: 'studie', date: '2026-12-13' },
  });
  const storeyId = h.editor.model.views[h.viewId]?.storeyId as string;
  const [sheetId] = run('sheet.place', { source: { kind: 'storey', id: storeyId } });
  return { ...h, run, sheetId: sheetId as string, m: () => h.editor.model };
}

const texts = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
const blockPrims = (ps: readonly Primitive[]) => ps.filter((p) => p.source.role === 'titleBlock');

describe('výkresy V3 – razítko', () => {
  it(`${T} / 3.6: Razítko CZ – studie = úzký pruh 180 × 20 mm vpravo dole s poli projektu a výkresu`, () => {
    const s = setup();
    s.run('sheet.update', { sheetId: s.sheetId, titleBlockId: TITLE_BLOCK_STUDY });
    const c = composeSheet(s.m(), s.sheetId);
    const lines = blockPrims(c?.paper.primitives ?? []).filter((p) => p.kind === 'line');
    const xs = lines.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.x) : []));
    const ys = lines.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(180);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(20);
    expect(Math.max(...xs)).toBeCloseTo((c?.frame.x ?? 0) + (c?.frame.w ?? 0), 0);
    expect(texts(blockPrims(c?.paper.primitives ?? []))).toEqual(
      expect.arrayContaining(['Ateliér Vzor', 'Dům Vzor', 'studie', 'Název výkresu', 'Číslo výkresu']),
    );
  });

  it(`${T} / 3.6: Duplikovat Razítko CZ = vlastní razítko, na výkrese stejné texty a čáry jako předloha`, () => {
    const s = setup();
    const before = composeSheet(s.m(), s.sheetId);
    const [blockId] = s.run('titleBlock.duplicate', { sourceId: 'cz', name: 'Razítko kanceláře' });
    expect(s.m().titleBlocks[blockId as string]).toMatchObject({ name: 'Razítko kanceláře', width: 180 });
    s.run('sheet.update', { sheetId: s.sheetId, titleBlockId: blockId });
    const after = composeSheet(s.m(), s.sheetId);
    const tb = (c: typeof before) => blockPrims(c?.paper.primitives ?? []);
    expect(texts(tb(after)).sort()).toEqual(texts(tb(before)).sort());
    expect(tb(after).filter((p) => p.kind === 'line').length).toBeGreaterThan(5);
    // Jeden krok Zpět vrátí razítko výkresu.
    s.editor.undo();
    expect(s.m().sheets[s.sheetId]?.titleBlockId).toBe('cz');
  });

  it(`${T} / Rozhodl Code 6: pole česky {Číslo výkresu} se uloží klíčem, víc polí i pevný text v jednom textu`, () => {
    const s = setup();
    expect(labelsToKeys(s.m(), 'Měřítko: {Měřítko}, {číslo VÝKRESU} {Neznámé}')).toBe(
      'Měřítko: {sheetScale}, {sheetNumber} {Neznámé}',
    );
    expect(keysToLabels(s.m(), '{sheetNumber}')).toBe('{Číslo výkresu}');
    const [blockId] = s.run('titleBlock.create', { name: 'Moje', width: 120, height: 30 });
    const [textId] = s.run('draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'text', at: { x: 5, y: 5 }, text: 'Stavba: {Název projektu} / {Stupeň dokumentace}' },
    });
    const d = s.m().drafts[textId as string];
    expect(d?.shape).toMatchObject({ text: 'Stavba: {projectName} / {stage}' });
    s.run('sheet.update', { sheetId: s.sheetId, titleBlockId: blockId });
    const c = composeSheet(s.m(), s.sheetId);
    expect(texts(c?.paper.primitives ?? [])).toContain('Stavba: Dům Vzor / studie');
  });

  it(`${T} / 3.6: vlastní pole projektu je v nabídce Vložit pole; prázdné pole se hlásí (zvýraznění v editoru)`, () => {
    const s = setup();
    s.run('project.addInfoField', { label: 'Číslo smlouvy', group: 'project', value: 'SoD 1' });
    const fields = fieldCatalog(s.m()).flatMap((g) => g.fields.map((f) => f.label));
    expect(fields).toEqual(expect.arrayContaining(['Číslo smlouvy', 'Číslo výkresu', 'Kancelář']));
    expect(fillFields(s.m(), null, '{officePhone}')).toEqual({ text: '', empty: true });
    const [blockId] = s.run('titleBlock.create', {});
    s.run('titleBlock.addField', {
      titleBlockId: blockId,
      field: 'Číslo smlouvy',
      at: { x: 2, y: 2 },
      prefix: 'Smlouva ',
    });
    s.run('sheet.update', { sheetId: s.sheetId, titleBlockId: blockId });
    expect(texts(composeSheet(s.m(), s.sheetId)?.paper.primitives ?? [])).toContain('Smlouva SoD 1');
  });

  it(`${T} / 3.6: logo kanceláře se vejde do obdélníku loga razítka; jiný formát než obrázek se odmítne`, () => {
    const s = setup();
    expect(composeSheet(s.m(), s.sheetId)?.images).toEqual([]);
    s.run('project.setInfo', { values: { officeLogo: LOGO } });
    const c = composeSheet(s.m(), s.sheetId);
    expect(c?.images).toHaveLength(1);
    const img = c?.images[0];
    expect(img?.src).toBe(LOGO);
    expect(img?.rect.w).toBeGreaterThan(5);
    const r = s.editor.execute('project.setInfo', { values: { officeLogo: 'https://example.com/logo.png' } });
    expect(r.ok).toBe(false);
  });

  it(`${T} / 3.6: smazání razítka vrátí výkresům Razítko CZ a smaže jeho kresbu; vestavěné nejde měnit`, () => {
    const s = setup();
    const [blockId] = s.run('titleBlock.duplicate', { sourceId: TITLE_BLOCK_STUDY });
    s.run('sheet.update', { sheetId: s.sheetId, titleBlockId: blockId });
    s.run('titleBlock.delete', { titleBlockId: blockId });
    expect(s.m().sheets[s.sheetId]?.titleBlockId).toBe('cz');
    expect(Object.values(s.m().drafts).some((d) => d.owner.kind === 'titleBlock')).toBe(false);
    expect(s.editor.execute('titleBlock.update', { titleBlockId: 'cz', name: 'X' }).ok).toBe(false);
    expect(s.editor.execute('sheet.update', { sheetId: s.sheetId, titleBlockId: 'nic' }).ok).toBe(false);
    expect(checkIntegrity(s.m())).toEqual([]);
  });

  it(`${T} / kontrola V3: výkres s odkazem na neexistující razítko hlásí kontrola celistvosti`, () => {
    const s = setup();
    const m = s.m();
    const sheet = m.sheets[s.sheetId];
    if (!sheet) throw new Error('výkres chybí');
    const broken = { ...m, sheets: { ...m.sheets, [s.sheetId]: { ...sheet, titleBlockId: 'ztracene' } } };
    expect(checkIntegrity(broken).map((x) => x.field)).toContain('titleBlockId');
  });

  it(`${T} / revize 2026-12-24 RV-4: kopie vlastního razítka drží posun od rohu rámečku`, () => {
    const s = setup();
    const [src] = s.run('titleBlock.create', { name: 'Moje', width: 120, height: 30 });
    s.run('titleBlock.update', { titleBlockId: src, offset: { x: -20, y: 5 } });
    const [copy] = s.run('titleBlock.duplicate', { sourceId: src });
    expect(s.m().titleBlocks[copy as string]?.offset).toEqual({ x: -20, y: 5 });
  });
});
