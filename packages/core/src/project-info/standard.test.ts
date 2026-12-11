import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { infoValue } from './info.ts';
import { infoStandardFile, readInfoStandard } from './standard.ts';

const office = () => {
  const f = fixture();
  f.run('project.setInfo', {
    values: { officeName: 'Ateliér Vzor', chiefDesigner: 'Ing. arch. Jan Vzorný', buildingName: 'Dům A' },
  });
  f.run('project.addInfoField', { label: 'Razítko kanceláře', key: 'seal', group: 'office', value: 'AV' });
  f.run('project.addInfoField', { label: 'Číslo smlouvy', key: 'contract', value: 'S-1' });
  return f;
};

describe('navrh-vykresove-listy / 3.2: kancelářský standard informací o projektu', () => {
  it('navrh-vykresove-listy 3.2: standard nese jen Zpracovatel, Projektanti a Vlastník (i vlastní pole)', () => {
    const file = infoStandardFile(office().model);
    expect(file.format).toBe('bim-light-project-info');
    expect(file.values).toEqual({
      officeName: 'Ateliér Vzor',
      chiefDesigner: 'Ing. arch. Jan Vzorný',
      seal: 'AV',
    });
    expect(file.custom.map((c) => c.key)).toEqual(['seal']);
  });

  it('navrh-vykresove-listy 3.2: načtení standardu nahradí kancelář, údaje stavby a projektu zůstanou; jeden krok Zpět', () => {
    const file = JSON.parse(JSON.stringify(infoStandardFile(office().model)));
    const f = fixture();
    f.run('project.setInfo', {
      values: { officeName: 'Stará kancelář', officeWeb: 'stara.example', site: 'Lhota' },
    });
    f.run('project.applyInfoStandard', { standard: file });
    expect(infoValue(f.model, 'officeName')).toBe('Ateliér Vzor');
    expect(infoValue(f.model, 'officeWeb')).toBe('');
    expect(infoValue(f.model, 'site')).toBe('Lhota');
    expect(infoValue(f.model, 'seal')).toBe('AV');
    f.editor.undo();
    expect(infoValue(f.model, 'officeName')).toBe('Stará kancelář');
  });

  it('navrh-vykresove-listy 3.2 / základ 35: cizí nebo poškozený soubor se odmítne s důvodem', () => {
    expect(() => readInfoStandard('{')).toThrow(/JSON/);
    expect(() => readInfoStandard({ format: 'jiny' })).toThrow(/není standard/);
    expect(() => readInfoStandard({ format: 'bim-light-project-info', values: { officeName: 3 } })).toThrow(
      /text/,
    );
    const badGroup = {
      format: 'bim-light-project-info',
      custom: [{ key: 'x', label: 'X', group: 'building' }],
    };
    expect(() => readInfoStandard(badGroup)).toThrow(/Zpracovatel/);
    // Hodnoty skupin mimo standard se tiše přeskočí (soubor z jiného nástroje).
    expect(readInfoStandard({ format: 'bim-light-project-info', values: { site: 'X' } }).values).toEqual({});
  });

  it('navrh-vykresove-listy 3.2: převzetí ze šablony (část obecná nastavení › informace o projektu)', () => {
    const src = office();
    const packed = src.editor.query('template.pack', {});
    if (!packed.ok) throw new Error(packed.error.message);
    const source = {
      format: 'bim-light-template',
      id: 'T',
      name: 'Kancelář',
      version: 1,
      ...(packed.data as object),
    };
    const f = fixture();
    f.run('project.applyStandards', { source, parts: { globals: ['projectInfo'] } });
    expect(infoValue(f.model, 'officeName')).toBe('Ateliér Vzor');
    expect(infoValue(f.model, 'buildingName')).toBe('');
    expect(infoValue(f.model, 'contract')).toBe('');
  });

  it('kontrola rozdílu V1: poškozený standard v šabloně se odmítne s důvodem, projekt se nezmění', () => {
    const src = office();
    const packed = src.editor.query('template.pack', {});
    if (!packed.ok) throw new Error(packed.error.message);
    const project = (packed.data as { project: { project: { info: unknown } } }).project;
    project.project.info = { values: {}, custom: [{ key: 'jobNumber', label: 'X', group: 'office' }] };
    const source = { format: 'bim-light-template', id: 'T', name: 'K', version: 1, project };
    const f = fixture();
    const r = f.editor.execute('project.applyStandards', { source, parts: { globals: ['projectInfo'] } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toMatch(/klíč/);
    expect(f.model.project.info).toBeUndefined();
  });
});
