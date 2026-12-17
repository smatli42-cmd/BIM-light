// Scéna skryte-hrany (style/items/hidden-edges.ts): v obou pohledech na čela skříní jsou police za dvířky
// čárkovaně; volba Nekreslit ve všech stylech je schová, viditelné hrany zůstanou.
import { expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { buildSample, findSample } from './index.ts';

it('katalog-pohledy-styly-zobrazeni / skryté hrany, ukázka skryte-hrany: police za dvířky čárkovaně, Nekreslit je schová', () => {
  const newId = sequentialIds();
  const editor = new Editor(buildSample(findSample('skryte-hrany')!, newId), {
    registry: createCoreRegistry(),
    newId,
  });
  const views = Object.values(editor.model.sections).filter((s) => s.name.startsWith('Pohled A1'));
  expect(views.map((v) => v.name).sort()).toEqual(['Pohled A12', 'Pohled A14']);
  const count = (role: (r: string) => boolean) =>
    views.map((v) => drawSection(editor.model, v.id).primitives.filter((p) => role(p.source.role)).length);
  const hidden = (r: string) => r.startsWith('skrytý dílec');
  for (const n of count(hidden)) expect(n).toBeGreaterThanOrEqual(2);
  const seen = count((r) => !hidden(r));
  expect(editor.execute('display.setHiddenEdges', { allStyles: true, mode: 'off' }).ok).toBe(true);
  expect(count(hidden)).toEqual([0, 0]);
  expect(count((r) => !hidden(r))).toEqual(seen);
});
