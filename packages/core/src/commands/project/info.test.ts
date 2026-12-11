import { describe, expect, it } from 'vitest';
import { infoGroups, infoOf, infoValue } from '../../project-info/info.ts';
import { fixture } from '../../testing/fixture.ts';

const fail = (f: ReturnType<typeof fixture>, name: string, params: unknown) => {
  const r = f.editor.execute(name, params);
  return r.ok ? '' : r.error.message;
};

describe('navrh-vykresove-listy / 3.2: informace o projektu – pole a hodnoty', () => {
  it('navrh-vykresove-listy 3.2: project.setInfo vyplní víc polí najednou jedním krokem Zpět; název = project.name', () => {
    const f = fixture();
    const before = f.model.project.name;
    f.run('project.setInfo', {
      values: { projectName: 'Rodinný dům Lipová', jobNumber: '2026-014', stage: 'DSP', date: '2026-12-11' },
    });
    expect(f.model.project.name).toBe('Rodinný dům Lipová');
    expect(infoValue(f.model, 'jobNumber')).toBe('2026-014');
    expect(infoValue(f.model, 'stage')).toBe('DSP');
    f.editor.undo();
    expect(f.model.project.name).toBe(before);
    expect(infoValue(f.model, 'jobNumber')).toBe('');
  });

  it('navrh-vykresove-listy 3.2: víceřádkové pole drží řádky, jednořádkové je spojí; prázdný text pole vymaže', () => {
    const f = fixture();
    f.run('project.setInfo', { values: { parcels: '123/4\r\n125  \n\n', jobNumber: ' A\nB ' } });
    expect(infoValue(f.model, 'parcels')).toBe('123/4\n125');
    expect(infoValue(f.model, 'jobNumber')).toBe('A B');
    f.run('project.setInfo', { values: { jobNumber: '' } });
    expect('jobNumber' in infoOf(f.model).values).toBe(false);
  });

  it('navrh-vykresove-listy 3.2: neznámé pole, špatné datum a prázdný název projektu se odmítnou', () => {
    const f = fixture();
    expect(fail(f, 'project.setInfo', { values: { nesmysl: 'x' } })).toMatch(/není/);
    expect(fail(f, 'project.setInfo', { values: { date: '11. 12. 2026' } })).toMatch(/RRRR-MM-DD/);
    expect(fail(f, 'project.setInfo', { values: { date: '2026-02-30' } })).toMatch(/RRRR-MM-DD/);
    expect(fail(f, 'project.setInfo', { values: { date: '2026-99-99' } })).toMatch(/RRRR-MM-DD/);
    expect(fail(f, 'project.setInfo', { values: { projectName: '  ' } })).toMatch(/prázdný/);
    expect(fail(f, 'project.setInfo', { values: {} })).toMatch(/aspoň jedno/);
  });

  it('navrh-vykresove-listy 3.2: skupiny Projekt, Stavba, Investor, Zpracovatel, Projektanti, Vlastník, Prezentace', () => {
    const f = fixture();
    const groups = infoGroups(f.model);
    expect(groups.map((g) => g.label)).toEqual([
      'Projekt',
      'Stavba',
      'Investor a objednatel',
      'Zpracovatel',
      'Projektanti',
      'Vlastník dokumentu',
      'Prezentace',
    ]);
    const kinds = Object.fromEntries(groups.flatMap((g) => g.fields).map((x) => [x.key, x.kind]));
    expect(kinds).toMatchObject({
      stage: 'stage',
      date: 'date',
      parcels: 'multiline',
      designerDetails: 'multiline',
    });
  });
});

describe('navrh-vykresove-listy / 3.2: vlastní pole (+ Přidat pole, přejmenovat, přesunout, smazat)', () => {
  it('navrh-vykresove-listy 3.2: přidané pole má trvalý klíč; přejmenování nechá klíč i hodnotu', () => {
    const f = fixture();
    const [key] = f.run('project.addInfoField', { label: 'Číslo smlouvy', group: 'project', value: 'S-7' });
    expect(key).toBe('custom1');
    f.run('project.updateInfoField', { key, label: 'Smlouva č.' });
    const field = infoGroups(f.model)[0]?.fields.at(-1);
    expect(field).toMatchObject({ key: 'custom1', label: 'Smlouva č.', value: 'S-7', custom: true });
    expect(fail(f, 'project.addInfoField', { label: 'Smlouva č.' })).toMatch(/už/);
    expect(fail(f, 'project.addInfoField', { label: 'X', key: 'jobNumber' })).toMatch(/už/);
  });

  it('navrh-vykresove-listy 3.2: přesun mezi vlastními poli skupiny a do jiné skupiny', () => {
    const f = fixture();
    f.run('project.addInfoField', { label: 'A', key: 'a' });
    f.run('project.addInfoField', { label: 'B', key: 'b' });
    f.run('project.moveInfoField', { key: 'b', index: 0 });
    expect(infoOf(f.model).custom.map((c) => c.key)).toEqual(['b', 'a']);
    f.run('project.moveInfoField', { key: 'b', group: 'office' });
    expect(infoGroups(f.model)[3]?.fields.at(-1)?.key).toBe('b');
  });

  it('navrh-vykresove-listy 3.2: smazání vlastního pole smaže i hodnotu; pevné pole smazat nejde', () => {
    const f = fixture();
    f.run('project.addInfoField', { label: 'Poznámka', key: 'note', multiline: true, value: 'a\nb' });
    expect(infoValue(f.model, 'note')).toBe('a\nb');
    f.run('project.updateInfoField', { key: 'note', multiline: false });
    expect(infoValue(f.model, 'note')).toBe('a b');
    f.run('project.deleteInfoField', { key: 'note' });
    expect(infoOf(f.model)).toEqual({ values: {}, custom: [] });
    expect(fail(f, 'project.deleteInfoField', { key: 'jobNumber' })).toMatch(/pevné/);
  });
});
