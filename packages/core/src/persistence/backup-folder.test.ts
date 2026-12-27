// Zálohy na disku při Uložit (docs/STAV-ukladani.md 26–35, zadání 2026-12-28 podle Revitu).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { BACKUP_LIST, listBackups, readBackup, storeBackup, type DiskBackup } from './backup-folder.ts';
import { MemoryBackups, MemoryDir, memoryProjectPlatform } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { serializeProject } from './project-file.ts';
import { saveProjectFile } from './project-io.ts';

const T = 'STAV-ukladani 26 / zálohy na disku';
const FILE = 'Dům.bim';

function setup(keep = 10) {
  let t = Date.parse('2026-12-28T08:00:00Z');
  const backups = new MemoryBackups();
  backups.keep = keep;
  const p = memoryProjectPlatform(() => new Date((t += 60_000)), backups);
  p.files.saveAsName = FILE;
  const archive = new ProjectArchive(p.archive, p.now);
  const root = backups.root as MemoryDir;
  let ids = 0;
  // Pořadí zápisů: soubor projektu se zapíše do stejného záznamu jako složka záloh.
  const save = p.files.save.bind(p.files);
  p.files.save = async (ref, text) => {
    const r = await save(ref, text);
    root.log.push(`zápis ${ref.name}`);
    return r;
  };
  const project = (name = 'Dům') => {
    const m = fixture().model;
    // Pokusné projekty mají stejné GlobalId; tady je každý jiný projekt.
    let model = { ...m, project: { ...m.project, id: `projekt-${++ids}` } };
    let ref: { name: string; writable: boolean; stamp?: string | undefined } | undefined;
    const text = () => serializeProject(model);
    return {
      key: model.project.id,
      text,
      change: (n: string) => (model = { ...model, project: { ...model.project, name: `${name} ${n}` } }),
      save: async (opts: { overwrite?: boolean } = {}) => {
        const r = await saveProjectFile(p, archive, model, { ref, ...opts });
        if (r.ok) ref = r.ref;
        return r;
      },
      /** Uložené stavy 1 … n po sobě. */
      async saves(n: number) {
        for (let i = 1; i <= n; i++) {
          this.change(String(i));
          await this.save();
        }
      },
    };
  };
  return { p, archive, backups, root, project };
}

const numbered = (dir?: MemoryDir) => [...(dir?.files.keys() ?? [])].filter((f) => f !== BACKUP_LIST).sort();
const nameIn = (text?: string) => (JSON.parse(text ?? '') as { project: { name: string } }).project.name;

describe(T, () => {
  it(`${T}: Uložit nejdřív zazálohuje předchozí obsah, pak teprve přepíše soubor; číslo roste`, async () => {
    const { p, root, project } = setup();
    const a = project();
    await a.saves(3);
    const dir = root.dirs.get('Dům – zálohy');
    expect(numbered(dir)).toEqual(['Dům.0001.bim', 'Dům.0002.bim']);
    expect(nameIn(dir?.files.get('Dům.0001.bim'))).toBe('Dům 1');
    expect(nameIn(p.files.disk.get(FILE))).toBe('Dům 3');
    expect(root.log.slice(0, 3)).toEqual(['zápis Dům.0001.bim', `zápis ${BACKUP_LIST}`, `zápis ${FILE}`]);
  });

  it(`${T}: uložení beze změny zálohu nedělá`, async () => {
    const { root, project } = setup();
    const a = project();
    await a.saves(2);
    await a.save();
    expect(numbered(root.dirs.get('Dům – zálohy'))).toEqual(['Dům.0001.bim']);
  });

  it(`${T}: nad počet se smaže nejstarší až po zápisu souboru; menší počet platí od dalšího uložení`, async () => {
    const { root, backups, project } = setup(3);
    const a = project();
    await a.saves(6);
    const dir = root.dirs.get('Dům – zálohy');
    expect(numbered(dir)).toEqual(['Dům.0003.bim', 'Dům.0004.bim', 'Dům.0005.bim']);
    expect(root.log.indexOf('smazat Dům.0001.bim')).toBeGreaterThan(
      root.log.lastIndexOf('zápis Dům.0004.bim'),
    );
    expect(root.log[root.log.indexOf('smazat Dům.0001.bim') - 1]).toBe(`zápis ${FILE}`);
    backups.keep = 1;
    expect(numbered(dir)).toHaveLength(3);
    a.change('7');
    await a.save();
    expect(numbered(dir)).toEqual(['Dům.0006.bim']);
  });

  it(`${T}: počet 0 = vypnuto, dosavadní zálohy zůstanou`, async () => {
    const { root, backups, project } = setup();
    const a = project();
    await a.saves(3);
    backups.keep = 0;
    a.change('další');
    expect(await a.save()).toMatchObject({ ok: true, backups: {} });
    expect(numbered(root.dirs.get('Dům – zálohy'))).toEqual(['Dům.0001.bim', 'Dům.0002.bim']);
  });
});

describe('STAV-ukladani 28 / mažou se jen vlastní zálohy', () => {
  const T2 = 'STAV-ukladani 28';

  it(`${T2}: cizí soubor se stejným tvarem názvu ani záloha, kterou někdo upravil, se nesmaže`, async () => {
    const { root, project } = setup(1);
    const a = project();
    await a.saves(2);
    const dir = root.dirs.get('Dům – zálohy')!;
    dir.files.set('Dům.0002.bim', 'cizí');
    dir.files.set('Dům.0001.bim', 'upravená');
    a.change('a');
    await a.save();
    a.change('b');
    await a.save();
    expect(numbered(dir)).toEqual(['Dům.0001.bim', 'Dům.0002.bim', 'Dům.0004.bim']);
    expect(dir.files.get('Dům.0002.bim')).toBe('cizí');
  });

  it(`${T2}: dva projekty stejného názvu mají každý svou podsložku, cizí složka zůstane nedotčená`, async () => {
    const { p, root, project } = setup();
    const foreign = await root.makeDir('Dům – zálohy');
    foreign.files.set('faktura.txt', 'x');
    const [a, b] = [project(), project()];
    await a.saves(2);
    p.files.disk.delete(FILE);
    await b.saves(2);
    expect([...foreign.files.keys()]).toEqual(['faktura.txt']);
    for (const [q, name] of [
      [a, 'Dům – zálohy (2)'],
      [b, 'Dům – zálohy (3)'],
    ] as const) {
      expect(numbered(root.dirs.get(name))).toEqual(['Dům.0001.bim']);
      expect((await listBackups(root, q.key)).map((x) => x.dir)).toEqual([name]);
    }
  });
});

describe('STAV-ukladani 28 / podsložka po chybě a po ručním mazání', () => {
  const T5 = 'STAV-ukladani 28';

  it(`${T5}: nepovedené založení seznamu nezabere podsložku, další záloha jde do ní`, async () => {
    const { root, project } = setup();
    const a = project();
    root.failWrite = (f) => f === BACKUP_LIST;
    await a.saves(2);
    const dir = root.dirs.get('Dům – zálohy')!;
    root.failWrite = dir.failWrite = undefined;
    a.change('3');
    await a.save();
    expect([...root.dirs.keys()]).toEqual(['Dům – zálohy']);
    expect(numbered(dir)).toEqual(['Dům.0001.bim']);
  });

  it(`${T5}: ručně smazané zálohy se do počtu neberou, starší kvůli nim nezmizí`, async () => {
    const { root, project } = setup(3);
    const a = project();
    await a.saves(4);
    const dir = root.dirs.get('Dům – zálohy')!;
    dir.files.delete('Dům.0002.bim');
    dir.files.delete('Dům.0003.bim');
    a.change('5');
    await a.save();
    expect(numbered(dir)).toEqual(['Dům.0001.bim', 'Dům.0004.bim']);
  });

  it(`${T5}: projekt v podsložce (2) v ní zůstane, i když první podsložka zmizí`, async () => {
    const { root, project } = setup();
    (await root.makeDir('Dům – zálohy')).files.set('faktura.txt', 'x');
    const a = project();
    await a.saves(2);
    root.dirs.delete('Dům – zálohy');
    a.change('3');
    await a.save();
    expect([...root.dirs.keys()]).toEqual(['Dům – zálohy (2)']);
    expect(numbered(root.dirs.get('Dům – zálohy (2)'))).toHaveLength(2);
  });
});

describe('STAV-ukladani 29 / selhání zálohy ani zápisu neztratí práci', () => {
  const T3 = 'STAV-ukladani 29';

  it(`${T3}: záloha nejde zapsat → soubor se uloží, důvod je ve výsledku a ve složce nic nezbyde`, async () => {
    const { p, root, backups, project } = setup();
    for (const bad of [(f: string) => f !== BACKUP_LIST, (f: string) => f === BACKUP_LIST]) {
      root.failWrite = bad;
      root.dirs.clear();
      const a = project();
      p.files.disk.clear();
      await a.saves(1);
      a.change('nový');
      const r = await a.save();
      expect(r).toMatchObject({ ok: true, backups: { problem: 'disk je plný' } });
      expect(nameIn(p.files.disk.get(FILE))).toBe('Dům nový');
      expect(numbered(root.dirs.get('Dům – zálohy'))).toEqual([]);
    }
    backups.problem = 'prohlížeč nepovolil zápis';
    const a = project();
    p.files.disk.clear();
    await a.saves(2);
    expect(nameIn(p.files.disk.get(FILE))).toBe('Dům 2');
  });

  it(`${T3}: bez vybrané složky se uloží bez hlášení a předchozí verze je v prohlížeči`, async () => {
    const { archive, backups, project } = setup();
    backups.root = undefined;
    const a = project();
    await a.saves(1);
    a.change('2');
    const r = await a.save();
    expect(r.ok && r.backups).toEqual({});
    expect((await archive.versions(a.key)).filter((v) => v.kind === 'manual')).toHaveLength(2);
  });

  it(`${T3}: spadne zápis souboru → soubor zůstane, záloha také a opakované pokusy starší zálohy nevytlačí`, async () => {
    const { p, root, project } = setup(2);
    const a = project();
    await a.saves(3);
    const before = p.files.disk.get(FILE);
    a.change('4');
    p.files.failSave = true;
    for (let i = 0; i < 4; i++) expect(await a.save()).toMatchObject({ ok: false, error: /disk je plný/ });
    expect(p.files.disk.get(FILE)).toBe(before);
    p.files.failSave = false;
    expect((await a.save()).ok).toBe(true);
    const dir = root.dirs.get('Dům – zálohy');
    expect(numbered(dir)).toEqual(['Dům.0002.bim', 'Dům.0003.bim']);
    expect(dir?.files.get('Dům.0003.bim')).toBe(before);
  });

  it(`${T3}: Přepsat soubor změněný jinde zazálohuje cizí změnu`, async () => {
    const { p, root, project } = setup();
    const a = project();
    await a.saves(1);
    p.files.disk.set(FILE, 'změna kolegy');
    a.change('2');
    expect(await a.save()).toMatchObject({ ok: false, changed: FILE });
    expect(root.dirs.size).toBe(0);
    await a.save({ overwrite: true });
    expect(root.dirs.get('Dům – zálohy')?.files.get('Dům.0001.bim')).toBe('změna kolegy');
  });
});

describe('STAV-ukladani 30 / záloha před převodem a seznam', () => {
  const T4 = 'STAV-ukladani 30';
  const older = (text: string) =>
    text.replace(/"schemaVersion":(\d+)/, (_m, v: string) => `"schemaVersion":${Number(v) - 1}`);

  it(`${T4}: starší formát jde do složky místo stažení a úklid ho nesmaže; bez složky se stáhne`, async () => {
    const { p, root, backups, project } = setup(1);
    const a = project();
    await a.saves(1);
    p.files.disk.set(FILE, older(a.text()));
    const r = await a.save({ overwrite: true });
    if (!r.ok) throw new Error('neuložilo se');
    expect(r.backups.converted?.inFolder).toBe(true);
    expect(r.backups.converted?.name).toMatch(/^Dům – před převodem \(formát \d+\)\.bim$/);
    expect(p.files.backups.size).toBe(0);
    await a.saves(3);
    expect(numbered(root.dirs.get('Dům – zálohy'))).toHaveLength(2);
    backups.problem = 'nejde';
    p.files.disk.set(FILE, older(a.text()));
    const again = await a.save({ overwrite: true });
    expect(again.ok && again.backups.converted?.inFolder).toBe(false);
    expect(p.files.backups.size).toBe(1);
  });

  it(`${T4}: dvě různé zálohy před převodem se nepřepíší, ani když se název liší jen velikostí písmen`, async () => {
    const root = new MemoryDir('Zálohy');
    const job = { key: 'k', savedAt: new Date(0) };
    const a = await storeBackup(root, { ...job, base: 'Dům', text: 'a', original: 'Dům – převod.bim' });
    root.dirs.get('Dům – zálohy')?.files.set('dům – převod (2).bim', 'cizí');
    const b = await storeBackup(root, { ...job, base: 'Dům', text: 'b', original: 'Dům – převod.bim' });
    expect([a, b]).toEqual(['Dům – převod.bim', 'Dům – převod (3).bim']);
  });

  it(`${T4}: seznam má nejnovější nahoře, záloha se přečte a smazaná se neukáže`, async () => {
    const { root, project } = setup();
    const a = project();
    await a.saves(4);
    const dir = root.dirs.get('Dům – zálohy');
    dir?.files.delete('Dům.0002.bim');
    const list = await listBackups(root, a.key);
    expect(list.map((b) => b.file)).toEqual(['Dům.0003.bim', 'Dům.0001.bim']);
    expect(nameIn(await readBackup(root, list[1] as DiskBackup))).toBe('Dům 1');
    expect(await listBackups(root, 'jiný')).toEqual([]);
  });
});
