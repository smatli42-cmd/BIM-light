import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { defineCommand } from '../commands/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import { parseProject, serializeProject } from './project-file.ts';

/** Model, ve kterém má první stěna nečíslo v souřadnici (jako po dělení nulou ve výpočtu). */
function withNaN(): Model {
  const f = fixture();
  const id = f.line({ x: 0, y: 0 }, { x: 5000, y: 0 });
  const w = f.wall(id);
  const bad = { ...w, path: { ...w.path, start: { x: Number.NaN, y: 0 } } };
  return { ...f.model, elements: { ...f.model.elements, [id]: bad } };
}

describe('revize 02-2: nečíslo (NaN, nekonečno) se neuloží jako null', () => {
  it('revize 02-2: uložení modelu s nečíslem se odmítne s cestou k hodnotě', () => {
    const m = withNaN();
    expect(() => serializeProject(m)).toThrow(/Neplatné číslo.*elements › .* › path › start › x/);
  });

  it('revize 02-2: záchranné stažení uloží i model s nečíslem (sekce 17a: záchrana vždy)', () => {
    const text = serializeProject(withNaN(), { rescue: true });
    expect(parseProject(text).ok).toBe(true);
  });

  it('revize 02-2: příkaz, jehož výsledek má nečíslo, se odmítne a model se nezmění', () => {
    const newId = sequentialIds();
    const registry = createCoreRegistry().register(
      defineCommand<Record<string, never>>({
        name: 'test.nan',
        label: 'Nečíslo',
        description: 'Testovací příkaz, který zapíše nečíslo do projektu.',
        group: 'Test',
        params: { type: 'object', properties: {} },
        run: (model) => ({
          model: {
            ...model,
            project: { ...model.project, roomArea: { atticLimit: Number.POSITIVE_INFINITY } },
          },
        }),
      }),
    );
    const editor = new Editor(createEmptyProject(newId, 'Ukázkový dům'), { registry, newId });
    const before = editor.model;
    const r = editor.execute('test.nan', {});
    expect(!r.ok && r.error.code).toBe('invalid');
    expect(!r.ok && r.error.message).toMatch(/project › roomArea › atticLimit/);
    expect(editor.model).toBe(before);
    expect(editor.preview('test.nan', {})).toBeNull();
  });
});
