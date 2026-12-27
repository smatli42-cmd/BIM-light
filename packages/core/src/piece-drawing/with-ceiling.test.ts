// Výkres kusu spolu s podhledy (STAV-vykres-kusu, STAV-podhledy): podhled nad skříní do výkresu kusu nepatří, v řezu
// místností zůstává i se skříní pod ním.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { drawSection } from '../section/draw.ts';
import { SolidScene } from '../solids-3d/scene-solids.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { pieceSections, pieceViews3d } from './names.ts';

const T = 'STAV-vykres-kusu s podhledy';

it(`${T}: řez místností ukáže podhled i skříň, výkres skříně jen skříň`, () => {
  const { editor, run } = sceneEditor('podhledy-rovne');
  const slab = Object.values(editor.model.ceilings)[0]!;
  if (slab.outline.kind !== 'room') throw new Error('Podhled má jít po místnosti');
  const c = editor.model.rooms[slab.outline.roomId]!.seed;
  const [cabinet] = run('cabinet.create', {
    ...{ storeyId: slab.storeyId, point: vec(c.x - 300, c.y - 200), width: 600, height: 2000, depth: 400 },
  }) as string[];
  const [cut] = run('section.create', {
    ...{ kind: 'section', points: [vec(c.x - 6000, c.y), vec(c.x + 6000, c.y)] },
  }) as string[];
  const [drawing] = run('pieceDrawing.create', { targetId: cabinet, view3d: true }) as string[];
  const ids = (ps: readonly Primitive[]) => new Set(ps.map((p) => p.source.elementId).filter(Boolean));

  const room = ids(drawSection(editor.model, cut!).primitives);
  expect([room.has(slab.id), room.has(cabinet!)]).toEqual([true, true]);
  for (const s of pieceSections(editor.model, drawing!)) {
    const shown = ids(drawSection(editor.model, s.id).primitives);
    expect([s.name, shown.has(cabinet!), shown.has(slab.id)]).toEqual([s.name, true, false]);
  }
  const [axo] = pieceViews3d(editor.model, drawing!);
  const solids = new Set(new SolidScene().solids(editor.model, axo!).map((x) => x.elementId));
  expect([...solids]).toEqual([cabinet]);
});
