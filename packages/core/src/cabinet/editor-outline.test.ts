// Připomínka uživatele 2026-12-11 (editor 2): „někdy se rozpadne zobrazení a chybí horní část bočních čar“ –
// v podkroví zakryla šikmá střecha mezi rovinou pohledu a skříní horní část hran (střecha se v editoru
// nekreslí, ale zakrývala). Obrys skříně v čele je vždy celý: levá i pravá hrana po celé výšce.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { CABINET_EDITOR_SCENE } from '../samples/scenes-nabytek.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId } from '../ids/index.ts';
import { drawCabinetEditorView } from './editor-view.ts';

const P = 'připomínka editor 2';

/** Délka svislých hran (pohledová hrana) v ose u = x, sloučená přes kusy. */
function edgeCover(ps: readonly Primitive[], x: number): number {
  const spans = ps.flatMap((p) => {
    if (p.kind !== 'line' || !p.source.elementId) return [];
    return p.points.slice(1).flatMap((b, i) => {
      const a = p.points[i]!;
      return Math.abs(a.x - x) < 0.5 && Math.abs(b.x - x) < 0.5
        ? [[Math.min(a.y, b.y), Math.max(a.y, b.y)]]
        : [];
    });
  });
  const ys = spans.flatMap(([a, b]) => [a!, b!]);
  return ys.length ? Math.max(...ys) - Math.min(...ys) : 0;
}

function outlineWhole(m: Model) {
  const c = Object.values(m.cabinets)[0]!;
  const ps = drawCabinetEditorView(m, c.id, 'front').primitives.filter((p) => p.source.elementId === c.id);
  const xs = ps.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.x) : []));
  const h = c.corpus!.height;
  expect(edgeCover(ps, Math.min(...xs))).toBeCloseTo(h, 0);
  expect(edgeCover(ps, Math.max(...xs))).toBeCloseTo(h, 0);
}

describe('připomínka editor 2 – obrys skříně celý', () => {
  it(`${P}: skříň v podkroví pod šikminou – levá a pravá hrana čela po celé výšce, i po dělení a šabloně`, () => {
    const app = new Editor(buildSample(CABINET_EDITOR_SCENE, sequentialIds()), {
      registry: createCoreRegistry(),
      newId: createGlobalId,
    });
    const id = Object.keys(app.model.cabinets)[0]!;
    outlineWhole(app.model);
    app.execute('cabinet.splitSpace', { cabinetId: id, path: [0], dir: 'rows' });
    outlineWhole(app.model);
    app.execute('cabinet.fromTemplate', { cabinetId: id, template: 'wardrobe' });
    outlineWhole(app.model);
    app.undo();
    outlineWhole(app.model);
  });
});
