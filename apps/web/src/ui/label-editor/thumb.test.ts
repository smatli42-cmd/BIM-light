// Obrázek typu popisky v seznamu (docs/navrh-editor-popisek.md, P3).
import { createCoreRegistry, createEmptyProject, Editor, labelTypesOf, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { labelThumb } from './scene.ts';

it('navrh-editor-popisek P3: obrázek typu dveří se překreslí, když se typ stane výchozím před dveřmi', () => {
  const newId = sequentialIds(1);
  const editor = new Editor(createEmptyProject(newId, 'Projekt'), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown) => {
    const r = editor.execute(name, params);
    if (!r.ok) throw new Error(r.error.message);
    return r.created;
  };
  run('labelType.create', { target: 'door', name: 'Číslo na poličce', shape: 'shelf' });
  const type = () =>
    Object.values(labelTypesOf(editor.model.display)).find((t) => t.name === 'Číslo na poličce')!;
  const before = type();
  const inAxis = labelThumb(editor.model, before);
  run('labelType.setDefault', { typeId: before.id, place: 'tag' });
  expect(type()).toBe(before);
  expect(labelThumb(editor.model, type())).not.toBe(inAxis);
});
