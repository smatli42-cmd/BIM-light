// Tvary stěny v ukázkovém domě (STAV-steny-tvar): lichoběžníková opěrná zídka u terasy – dole 400, nahoře
// (u domu) 250, výška 1 000 mm. Jen příkazy.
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
