// Zkušební stavby 5-14 a 5-16: výkres linky do L kótoval v řezu odříznuté rameno desky, výkres kusu založený ze sady
// Elektro byl celý šedý.
import { expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { pieceSections } from './names.ts';
import { furnitureSpan } from './spans.ts';

const N = 'zkušební stavby';

it(`${N} 5-14: řez linkou do L měří jen část desky, kterou ukazuje; pohled z boku celou`, () => {
  const { editor, run } = sceneEditor('linka');
  const deck = must(
    Object.values(editor.model.worktops).find(
      (w) => (worktopGeometry(editor.model, w)?.outline.flatMap((o) => o.outer) ?? []).length === 6,
    ),
  );
  const asm = must(
    Object.values(editor.model.furnitureAssemblies).find((a) =>
      a.memberIds.includes(deck.cabinetIds[0] ?? ''),
    ),
  );
  const width = (side: 'section' | 'left' | 'right', look?: 'left' | 'right') => {
    const [id] = run('pieceDrawing.create', { targetId: asm.id, sides: [side] });
    const d = must(id);
    const s = must(pieceSections(editor.model, d)[0]);
    if (look) run('pieceDrawing.setCut', { sectionId: s.id, look });
    const span = furnitureSpan(editor.model, must(editor.model.sections[s.id]), deck.id);
    editor.undo();
    return span ? span.u1 - span.u0 : 0;
  };
  // Druhé rameno stojí vpravo: řez s pohledem vlevo ho má za zády.
  expect(width('left')).toBeGreaterThan(1000);
  expect(width('section', 'left')).toBeLessThan(700);
});

it(`${N} 5-16: výkres kusu založený z půdorysu v sadě Elektro nemá šedý nábytek`, () => {
  const { editor, run } = sceneEditor('linka');
  const plan = must(Object.values(editor.model.views)[0]);
  run('view.setStyle', { viewId: plan.id, styleId: 'style-electro' });
  const targetId = must(Object.keys(editor.model.furnitureAssemblies)[0]);
  const [id] = run('pieceDrawing.create', { targetId, sides: ['front'] });
  const s = must(pieceSections(editor.model, must(id))[0]);
  expect(editor.model.display.styles[s.styleId]?.presetOf).toBe('project');
});
