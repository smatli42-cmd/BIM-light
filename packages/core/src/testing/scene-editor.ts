// Pomůcka testů: editor nad ukázkovou scénou; `run` je příkaz, který musí projít, a vrátí založené prvky.
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';

export function sceneEditor(key: string) {
  const sample = findSample(key);
  if (!sample) throw new Error(`Ukázka „${key}“ chybí`);
  const editor = new Editor(buildSample(sample, sequentialIds()), {
    registry: createCoreRegistry(),
    newId: sequentialIds(9),
  });
  const run = (name: string, params: unknown): string[] => {
    const r = editor.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return [...(r.created ?? [])];
  };
  return { editor, run };
}
