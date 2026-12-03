// Pomůcka testů mezipaměti kresby: ukázkový dům s editorem (dům se staví jednou, model je neměnný).
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { allWalls } from '../wall/queries.ts';

let built: Model | null = null;

export function houseEditor() {
  const sample = findSample('dum');
  if (!sample) throw new Error('Ukázka „dum“ chybí');
  built ??= buildSample(sample, sequentialIds());
  const editor = new Editor(built, { registry: createCoreRegistry(), newId: sequentialIds(9) });
  const run = (name: string, params: unknown) => {
    const r = editor.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return editor.model;
  };
  // Pohled podlaží s nejvíc stěnami (přízemí) a jeden pohled jiného podlaží.
  const count = (storeyId: Id) => allWalls(editor.model).filter((w) => w.storeyId === storeyId).length;
  const views = Object.values(editor.model.views).sort((a, b) => count(b.storeyId) - count(a.storeyId));
  const view = views[0];
  const other = views.find((v) => v.storeyId !== view?.storeyId);
  if (!view || !other) throw new Error('Ukázkový dům nemá dva pohledy různých podlaží');
  const wallId = allWalls(editor.model).find((w) => w.storeyId === view.storeyId)?.id as Id;
  const section = Object.values(editor.model.sections).find((s) => s.kind === 'section');
  if (!section) throw new Error('Ukázkový dům nemá řez');
  return { editor, run, viewId: view.id, otherViewId: other.id, wallId, sectionId: section.id };
}
