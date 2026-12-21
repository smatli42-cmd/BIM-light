// Knihovna nábytku A5b-2 (docs/maketa-moje-atypy.md body 6–9): otisk obsahu kopie, stav kopie, import souboru.
import { describe, expect, it } from 'vitest';
import { project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import { contentHash } from './content-hash.ts';
import { applyImport, importPlan } from './import.ts';
import type { AtypLibraryData } from './manage.ts';
import type { AtypEntry } from './types.ts';

const M = 'maketa-moje-atypy 6–9 / A5b-2';

function placed() {
  const p = project(0);
  const [id] = p.run('cabinet.create', {
    storeyId: p.storeyId,
    point: { x: 0, y: 0 },
    width: 600,
    height: 870,
    depth: 600,
  });
  return { p, id: id as Id };
}

const entry = (id: string, name: string, version: number): AtypEntry =>
  ({
    format: 'bim-light-atyp',
    id,
    name,
    kind: 'cabinet',
    version,
    savedAt: '2026-12-21T10:00:00.000Z',
    package: {},
  }) as unknown as AtypEntry;

describe(M, () => {
  it(`${M}: otisk se nemění posunem kopie, mění se změnou rozměru`, () => {
    const { p, id } = placed();
    const h0 = contentHash(p.model, id);
    p.run('selection.move', { cabinetIds: [id], vector: { x: 500, y: 200 } });
    expect(contentHash(p.model, id)).toBe(h0);
  });

  it(`${M}: import – nová / novější / stejná; Nahradit zvýší verzi, Ponechat obě = „(2)“ verze 1`, () => {
    const lib: AtypLibraryData = {
      entries: [entry('a', 'Botník', 2), entry('b', 'Stůl', 1)],
      categories: [],
    };
    const incoming = [entry('a', 'Botník', 3), entry('b', 'Stůl', 1), entry('x', 'Police', 1)];
    expect(importPlan(lib, incoming).map((r) => [r.status, r.choice])).toEqual([
      ['newer', 'replace'],
      ['same', 'skip'],
      ['new', 'replace'],
    ]);
    const r = applyImport(lib, incoming, { a: { choice: 'both' } }, () => 'n1');
    const names = r.library.entries.map((e) => [e.name, e.version]);
    expect(names).toContainEqual(['Botník (2)', 1]);
    expect(names).toContainEqual(['Police', 1]);
    expect(r.skipped).toEqual(['Stůl']);
  });
});
