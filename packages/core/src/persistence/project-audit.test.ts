// Kontrola modelu při otevření souboru (revize 02-1; vzor Revit Audit): soubor s odkazy do prázdna se
// otevře a řekne, co je poškozené; nic se nemaže. Část modelu s poškozeným tvarem se otevřít nedá
// (použije se starší verze z prohlížeče).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { MemoryArchive } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { PROJECT_FORMAT, parseProject, serializeProject } from './project-file.ts';

/** Projekt se stěnou jako data souboru (k poškození v testu). */
function saved() {
  const f = fixture();
  const wallId = f.line(vec(0, 0), vec(4000, 0));
  const data = JSON.parse(serializeProject(f.model)) as Record<string, Record<string, unknown>>;
  return { f, wallId, data, text: (d: unknown = data) => JSON.stringify(d) };
}

describe('revize 02-1: kontrola modelu při načtení projektu', () => {
  it('revize 02-1: zdravý projekt se načte bez porušení', () => {
    const r = parseProject(saved().text());
    expect(r.ok && r.issues).toEqual([]);
  });

  it('revize 02-1: odkaz na neexistující typ – soubor se otevře, stěna zůstane a seznam řekne, co je poškozené', () => {
    const { wallId, data, text } = saved();
    (data['elements']![wallId] as { typeId: string }).typeId = 'neni';
    const r = parseProject(text());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.model.elements[wallId]?.typeId).toBe('neni');
    expect(r.issues.map((i) => [i.kind, i.id, i.field])).toEqual([['dangling-ref', wallId, 'typeId']]);
    expect(r.issues[0]?.message).toMatch(/neexistuje/);
  });

  it('revize 02-1: chybějící část modelu se doplní prázdná a ohlásí, ostatní data zůstanou', () => {
    const { wallId, data, text } = saved();
    delete data['stairs'];
    delete data['materials'];
    const r = parseProject(text());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.model.stairs).toEqual({});
    expect(r.model.elements[wallId]).toBeTruthy();
    const missing = r.issues.filter((i) => i.kind === 'missing-part').map((i) => i.part);
    expect(missing.sort()).toEqual(['materials', 'stairs']);
    // Vrstvy typů stěn teď míří na materiály, které v souboru nejsou.
    expect(r.issues.some((i) => i.kind === 'dangling-ref' && i.target?.part === 'materials')).toBe(true);
  });

  it('revize 02-1: část, která není objekt, nebo záznam, který není objekt, se neotevře', () => {
    const broken = (change: (d: Record<string, unknown>) => void) => {
      const { data, text } = saved();
      change(data);
      const r = parseProject(text());
      return r.ok ? '' : r.error;
    };
    expect(broken((d) => (d['materials'] = 5))).toMatch(/poškozená část „materials“/);
    expect(broken((d) => (d['openings'] = []))).toMatch(/poškozená část „openings“/);
    expect(broken((d) => (d['relations'] = { x: null }))).toMatch(/poškozená část „relations“/);
    expect(broken((d) => (d['display'] = 'x'))).toMatch(/poškozená část „display“/);
    expect(broken((d) => delete d['display'])).toMatch(/chybí nastavení zobrazení/);
  });

  it('revize 02-1: poškozená poslední verze v prohlížeči – otevře se předchozí (dřív poškození nepoznal)', async () => {
    const { f, data } = saved();
    let n = 0;
    const archive = new ProjectArchive(new MemoryArchive(), () => new Date(2026, 11, 3, 10, n++));
    await archive.save({ model: f.model, kind: 'auto', dirty: true });
    const bad = JSON.stringify({ ...data, format: PROJECT_FORMAT, dimensions: 'rozbité' });
    await archive.save({ model: f.model, kind: 'auto', dirty: true, text: bad });
    const r = await archive.loadLatest(f.model.project.id);
    expect(r.ok && r.fallback).toBe(true);
    expect(r.ok && r.issues).toEqual([]);
  });
});
