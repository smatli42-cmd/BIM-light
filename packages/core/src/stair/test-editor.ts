// Pomocník testů schodiště (K3): editor jádra s registrem a přístupem k modelu – volání jako AI (JSON) i čtení
// spočítané geometrie. Jen pro testy (soubor se neexportuje z index.ts).
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';

export function testEditor() {
  const newId = sequentialIds();
  const editor = new Editor(createEmptyProject(newId, 'Zkouška'), { registry: createCoreRegistry(), newId });
  const raw = (name: string, args: unknown = {}) => {
    const params: unknown = JSON.parse(JSON.stringify(args));
    const isQuery = !!createCoreRegistry().getQuery(name);
    const r = isQuery ? editor.query(name, params) : editor.execute(name, params);
    return JSON.parse(JSON.stringify(r)) as {
      ok: boolean;
      data?: unknown;
      created?: string[];
      error?: { code: string; message: string };
    };
  };
  const call = <T = unknown>(name: string, args: unknown = {}): T => {
    const r = raw(name, args);
    if (!r.ok) throw new Error(`${name}: ${r.error?.message}`);
    return (r.data ?? r.created) as T;
  };
  const model = (): Model => editor.model;
  const storeyId = Object.keys(editor.model.storeys)[0] ?? '';
  return { editor, raw, call, model, storeyId };
}
