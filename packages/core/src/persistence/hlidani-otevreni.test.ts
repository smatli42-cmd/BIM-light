// Otevření souboru (schválné chyby 30. 12. 2026): neplatná verze formátu, projekt bez pohledu, soubor vybraný
// v dialogu při neuložené práci a druh první verze v úložišti.
import { describe, expect, it } from 'vitest';
import { fixture, room } from '../testing/fixture.ts';
import { memoryProjectPlatform } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { parseProject, serializeProject } from './project-file.ts';
import { loadProjectText, openProjectFile, saveProjectFile } from './project-io.ts';

const T = 'základ 9 / hlídání otevření';

function platform() {
  let t = Date.parse('2026-12-30T08:00:00Z');
  const p = memoryProjectPlatform(() => new Date((t += 60_000)));
  return { p, archive: new ProjectArchive(p.archive, p.now) };
}

describe(T, () => {
  it.each([[null], ['196'], [195.5], [-1], [{}]])(`${T}: verze formátu %j se odmítne se zprávou`, (v) => {
    const file = JSON.parse(serializeProject(fixture().model)) as Record<string, unknown>;
    const r = parseProject(JSON.stringify({ ...file, schemaVersion: v }));
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('platnou verzi') });
  });

  it.each([[{}], [null], [[]]])(`${T}: projekt s pohledy %j se neotevře jako prázdná plocha`, (views) => {
    const file = JSON.parse(serializeProject(fixture().model)) as Record<string, unknown>;
    const r = parseProject(JSON.stringify({ ...file, views }));
    expect(r.ok).toBe(false);
  });

  it.each([
    ['work', 'zná', 'Dům.bim'],
    ['cancel', 'nezná', undefined],
  ] as const)(
    `${T}: volba %s při neuložené práci – program pak vybraný soubor %s`,
    async (answer, _text, name) => {
      const { p, archive } = platform();
      const f = fixture();
      p.files.saveAsName = 'Dům.bim';
      expect((await saveProjectFile(p, archive, f.model)).ok).toBe(true);
      // Odkaz na soubor prohlížeč zapomněl, uživatel ho vybral znovu.
      p.files.refs.clear();
      room(f);
      await archive.save({ model: f.model, kind: 'auto', dirty: true, fileName: 'Dům.bim' });
      p.files.picked = 'Dům.bim';
      await openProjectFile(p, archive, { unsaved: async () => answer });
      expect((await p.files.recall(f.model.project.id))?.name).toBe(name);
    },
  );

  it(`${T}: soubor dnešního formátu načtený mostem je v úložišti „otevřený“`, async () => {
    const { archive } = platform();
    const m = fixture().model;
    expect((await loadProjectText(archive, serializeProject(m), 'Dům.bim')).ok).toBe(true);
    expect((await archive.versions(m.project.id)).map((v) => v.kind)).toEqual(['opened']);
  });
});
