// Tvary stěny v ukázkovém domě (STAV-steny-tvar): lichoběžníková opěrná zídka u terasy – dole 400, nahoře
// (u domu) 250, výška 1 000 mm; květinový záhon z obrysu (ŽB, zaoblený roh) převedený z 2D čáry. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { SampleContext } from './types.ts';

export function houseWallShapes(c: SampleContext) {
  c.run('wall.create', {
    storeyId: c.storeyId,
    typeId: c.type('ŽB stěna 200'),
    path: { kind: 'line', start: vec(7500, -3000), end: vec(7500, -700) },
    side: 'right',
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 1000 } },
    thicknessStart: 400,
    thicknessEnd: 250,
  });
}

/** Záhon u terasy: 2D čára obrysu převedená na stěnu z obrysu (ŽB, výška 450 mm). */
export function houseOutlineWall(c: SampleContext) {
  const [d] = c.run('draft.create', {
    storeyId: c.storeyId,
    shape: {
      kind: 'polyline',
      path: {
        points: [vec(8000, -3000), vec(9500, -3000), vec(9500, -2200), vec(8800, -1500), vec(8000, -1500)],
        bulges: [0, 0, 0.2, 0, 0],
        closed: true,
      },
    },
  });
  c.run('wall.fromDraft', {
    draftId: d,
    typeId: c.type('ŽB stěna 200'),
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 450 } },
    deleteDraft: true,
  });
}
