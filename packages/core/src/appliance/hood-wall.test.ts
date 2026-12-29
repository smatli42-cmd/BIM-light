// Zkušební stavby 5-11 a 5-12: komínová digestoř visela 50 mm od zdi a ve výkresu linky chyběla.
import { expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { itemOutline } from '../item/frame.ts';
import { builtinOf } from '../item/template-for.ts';
import { pieceSections } from '../piece-drawing/names.ts';
import { drawSection } from '../section/draw.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { allWalls } from '../wall/queries.ts';

const N = 'zkušební stavby';

function kitchen() {
  const { editor, run } = sceneEditor('linka');
  const m = editor.model;
  const hood = must(
    Object.values(m.items).find((it) => builtinOf(m.itemTypes[it.typeId]?.source) === 'hood'),
  );
  return { m, hood, editor, run };
}

it(`${N} 5-11: komínová digestoř stojí zády na líci stěny za varnou deskou`, () => {
  const { m, hood } = kitchen();
  const faces = allWalls(m).map((w) => wallFootprint(m, w).map((p) => p.y));
  const back = Math.max(...itemOutline(m, hood).map((p) => p.y));
  // Zadní stěna je vodorovná: její líc do místnosti má nejmenší y ze stěn, které leží celé u linky.
  const face = Math.min(...faces.filter((ys) => Math.min(...ys) > 2000).flat());
  expect(back).toBeCloseTo(face, 3);
});

it(`${N} 5-12: digestoř je ve výkresu linky, jiný výkres ji neukáže`, () => {
  const { hood, editor, run } = kitchen();
  const draws = (targetId: string) => {
    const [id] = run('pieceDrawing.create', { targetId, sides: ['front'] });
    const view = must(pieceSections(editor.model, must(id))[0]);
    return drawSection(editor.model, view.id).primitives.some((p) => p.source.elementId === hood.id);
  };
  const asm = Object.values(editor.model.furnitureAssemblies);
  const own = must(asm.find((a) => a.name === 'Kuchyňská linka' && a.memberIds.length > 7));
  const wardrobe = must(asm.at(-1));
  expect([draws(own.id), draws(wardrobe.id)]).toEqual([true, false]);
});
