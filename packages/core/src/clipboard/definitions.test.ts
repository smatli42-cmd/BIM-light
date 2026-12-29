// Typy a materiály při kopii mezi projekty (docs/STAV-kopie-mezi-projekty.md, Rozhodl Code; základ 21, Revit
// Copy / Paste, Archicad atributy): stejný obsah = použije se definice projektu, stejný název s jiným obsahem
// = kopie „Název (2)“; balíček starší verze projde migrací, novější se odmítne.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { SCHEMA_VERSION } from '../model/types.ts';
import { isNumberedCopy } from './def-rules.ts';
import { readClipPackage } from './read.ts';
import { errors, pack, project, roomWalls } from './testing.ts';
import type { ClipPackage, DefinitionUse } from './types.ts';

const wallTypeOf = (m: ReturnType<typeof project>['model'], id: Id) =>
  m.wallTypes[m.elements[id]?.typeId ?? '']?.name;

describe('kopie mezi projekty – definice', () => {
  it('kopie mezi projekty 3: stejný typ z knihovny v jiném projektu (jiná id) se použije, nepřidá', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const t = project(2);
    const typesBefore = Object.keys(t.model.wallTypes).length;
    const matsBefore = Object.keys(t.model.materials).length;
    const made = t.run('clipboard.paste', { package: pack(p, { wallIds: walls }), storeyId: t.storeyId });
    expect(Object.keys(t.model.wallTypes)).toHaveLength(typesBefore);
    expect(Object.keys(t.model.materials)).toHaveLength(matsBefore);
    expect(t.model.elements[made[0] as Id]?.typeId).toBe(t.byName('wallTypes', 'Zdivo 300'));
  });

  it('kopie mezi projekty 3: kolize názvů – stejný název, jiný obsah = kopie „Zdivo 300 (2)“', () => {
    const p = project(1);
    const walls = roomWalls(p);
    p.run('wallType.setMark', { typeId: p.byName('wallTypes', 'Zdivo 300'), mark: 'Z9' });
    const t = project(2);
    const pkg = pack(p, { wallIds: walls });
    const uses = t.query<{ definitions: DefinitionUse[] }>('clipboard.inspect', { package: pkg }).definitions;
    expect(uses.find((u) => u.part === 'wallTypes')).toMatchObject({ action: 'rename', as: 'Zdivo 300 (2)' });
    const made = t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId });
    expect(wallTypeOf(t.model, made[0] as Id)).toBe('Zdivo 300 (2)');
    expect(t.model.wallTypes[t.byName('wallTypes', 'Zdivo 300')]?.mark).not.toBe('Z9');
    // Druhé vložení stejného balíčku použije už přidanou kopii (stejný obsah), další nepřibude.
    const again = t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId, point: vec(9000, 0) });
    expect(wallTypeOf(t.model, again[0] as Id)).toBe('Zdivo 300 (2)');
    expect(Object.values(t.model.wallTypes).filter((x) => x.name.startsWith('Zdivo 300'))).toHaveLength(2);
    expect(errors(t.model)).toEqual([]);
  });

  it('kopie mezi projekty 3: za kopii „(2)“ se bere jen stejný název s číslem, ne jiný stejně dlouhý', () => {
    expect(isNumberedCopy('Zdivo 300 (2)', 'Zdivo 300')).toBe(true);
    for (const other of ['Zdivo 400 (2)', 'Zdivo 300 (nové)', 'Zdivo 300', 'Zdivo 300 (2) A'])
      expect(isNumberedCopy(other, 'Zdivo 300')).toBe(false);
  });

  it('kopie mezi projekty 2: balíček starší verze (77) projde migrací a vloží se', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const [roomId] = p.run('room.create', { storeyId: p.storeyId, point: vec(2000, 1500) });
    p.run('covering.assign', {
      roomId,
      place: 'floor',
      typeId: p.byName('coveringTypes', 'Dlažba 600×600 šedá'),
    });
    const pkg = pack(p, { ids: [...walls, roomId] });
    // Tvar verze 77: materiály knihovny úprav povrchů ještě v kategorii Omítky (migrace 77 → 78).
    const materials = Object.fromEntries(
      Object.entries(pkg.model.materials).map(([id, m]) => [
        id,
        m.source?.libraryId === 'bim-light-coverings' ? { ...m, category: 'Omítky' } : m,
      ]),
    );
    const old = { ...pkg, model: { ...pkg.model, schemaVersion: 77, materials } } as ClipPackage;
    const read = readClipPackage(JSON.parse(JSON.stringify(old)));
    expect(read.model.schemaVersion).toBe(SCHEMA_VERSION);
    const tile = Object.values(read.model.materials).find(
      (m) => m.source?.libraryId === 'bim-light-coverings',
    );
    expect(tile?.category).toBe('Povrchové úpravy');
    expect(Object.keys(read.model.schedules)).toEqual([]);
    const t = project(2);
    t.run('clipboard.paste', { package: old, storeyId: t.storeyId });
    expect(Object.values(t.model.rooms)).toHaveLength(1);
    expect(errors(t.model)).toEqual([]);
  });

  it('kopie mezi projekty 2: balíček z novější verze programu se odmítne', () => {
    const p = project(1);
    const pkg = pack(p, { wallIds: roomWalls(p) });
    const t = project(2);
    const newer = { ...pkg, model: { ...pkg.model, schemaVersion: SCHEMA_VERSION + 1 } };
    const r = t.editor.execute('clipboard.paste', { package: newer, storeyId: t.storeyId });
    expect(r.ok ? '' : r.error.message).toMatch(/novější verze programu/);
  });

  it('kopie mezi projekty 2: cizí obsah schránky se odmítne', () => {
    const t = project(2);
    const r = t.editor.execute('clipboard.paste', { package: { format: 'jiny' }, storeyId: t.storeyId });
    expect(r.ok ? '' : r.error.message).toMatch(/neobsahuje výběr z BIM-light/);
  });

  it('kopie mezi projekty 2 (kontrola kroku): poškozený balíček – id mimo balíček, základ NaN – se odmítne', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const pkg = pack(p, { wallIds: walls }) as unknown as Record<string, unknown>;
    const t = project(2);
    const paste = (bad: Record<string, unknown>) => {
      const r = t.editor.execute('clipboard.paste', { package: { ...pkg, ...bad }, storeyId: t.storeyId });
      return r.ok ? '' : r.error.message;
    };
    expect(paste({ selection: { wallIds: ['NEEXISTUJE'] } })).toMatch(/poškozený/);
    expect(paste({ selection: { wallIds: 'x' } })).toMatch(/poškozený/);
    expect(paste({ base: { x: 'a', y: 0 } })).toMatch(/poškozený/);
    expect(paste({})).toBe('');
  });
});
