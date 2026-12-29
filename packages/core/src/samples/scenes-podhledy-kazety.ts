// Scéna kazet, lamel a akustické desky (návrh podhledů, etapa P9): kancelář 7 200 × 5 000 s kazetami z makety, chodba
// s dřevěnými lamelami a malá zasedačka s děrovanou deskou, řezy oběma a výkres s legendou a výpisem.
import { vec } from '../geometry/index.ts';
import { flat, sectionAt } from './scenes-podhledy.ts';
import type { Sample } from './types.ts';

export const CEILING_TILES: Sample = {
  key: 'podhledy-kazety',
  title: 'Podhledy: kazety, lamely a akustická deska',
  description:
    'Kancelář 7 200 × 5 000 s kazetami 600 × 600 ve výšce +2,600, chodba s lamelami a zasedačka s děrovanou deskou. Otevři ' +
    'pohled „Podhledy 1.NP“, klikni do kazet a v části Rastr kazet zvol Od rohu: krajní řada se změní ze 400 na 200 mm ' +
    'a celých kazet je 96. Bodovka z karty Přidat sedne na střed kazety, Alt ji nechá volně. Řez A vede kazetami, řez B lamelami.',
  kind: 'scena',
  date: '2026-12-29',
  build(c) {
    const { hall, living, bath } = flat(c);
    c.run('room.update', { roomId: living, name: 'Kancelář' });
    c.run('room.update', { roomId: bath, name: 'Malá zasedačka' });
    c.run('ceiling.create', { roomId: living, clearHeight: 2600, typeId: 'po5' });
    c.run('ceiling.create', { roomId: hall, clearHeight: 2500, typeId: 'po7' });
    c.run('ceiling.create', { roomId: bath, clearHeight: 2600, typeId: 'po6' });
    for (const x of [1500, 5700])
      for (const y of [1300, 3700])
        c.run('ceiling.addFixture', { storeyId: c.storeyId, kind: 'spot', point: vec(x, y), tile: true });
    sectionAt(c, 1350);
    sectionAt(c, -1400);
    const view = Object.values(c.model.views).find((v) => v.kind === 'ceiling');
    if (view) c.run('ceiling.createSheet', { viewId: view.id });
    c.run('view3d.create', {
      name: 'Podhled zespodu',
      camera: {
        ...{ projection: 'perspective', focalLength: 18, aspect: 1.5 },
        ...{ position: { x: 6300, y: 600, z: 1300 }, target: { x: 2300, y: 3300, z: 2200 } },
      },
    });
  },
};
