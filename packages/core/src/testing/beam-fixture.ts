// Testovací projekt s trámy (S4a): prázdný projekt, editor a zkratky pro příkazy trámů. Jen pro testy.
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Beam } from '../beam/types.ts';

export function beamProject() {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(ed.model.storeys)[0] as string;
  const run = (name: string, p: Record<string, unknown>) => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created ?? [];
  };
  const beam = (p: Record<string, unknown>) => run('beam.create', { storeyId, ...p })[0] as string;
  const get = (id: string) => ed.model.elements[id] as Beam;
  return { ed, storeyId, run, beam, get, viewId: Object.keys(ed.model.views)[0] as string };
}
