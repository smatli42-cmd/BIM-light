// Scéna pohledu na strop (návrh podhledů, etapa P5): obývací pokoj z předlohy Pás s LED, v chodbě kazety a v koupelně
// deska do vlhka, takže pohled ukazuje tóny výšek, čela, LED, záclony, rastr i značky skladeb najednou.
import { southWall } from './scenes-podhledy-hrany.ts';
import { flat, H, sectionAt, tableAndKitchen } from './scenes-podhledy.ts';
import type { Sample } from './types.ts';

export const CEILING_VIEW: Sample = {
  key: 'podhledy-strop',
  title: 'Podhledy: pohled na strop',
  description:
    'Byt s hotovými podhledy a výkresem stropu. Otevři Obsah › Pohledy › „Podhledy 1.NP“: tmavší plocha je níž, ' +
    'v rámečku je skladba a výška. Klikni do plochy nebo na hranu a panel nabídne, co k ní jde; ' +
    'tlačítko Dvě okna ukáže pod výkresem řez.',
  kind: 'scena',
  date: '2026-12-27',
  build(c) {
    const { hall, living, bath, north } = flat(c);
    tableAndKitchen(c, north);
    // Základní výška, pás po obvodu a LED jsou z předlohy, zbytek se přidal rukou.
    const [ceilingId = ''] = c.run('ceiling.create', { roomId: living, clearHeight: 2650, preset: 'band' });
    const add = (p: Record<string, unknown>) => c.run('ceiling.addLevel', { ceilingId, ...p })[0] ?? '';
    add({
      ...{ kind: 'drop', name: 'Nad linkou', clearHeight: 2400 },
      ...{ center: { x: 1800, y: H - 750 }, width: 3600, depth: 1500 },
    });
    const island = add({
      ...{ kind: 'island', name: 'Nad stolem', clearHeight: 2400 },
      ...{ center: { x: 1900, y: 2300 }, width: 1800, depth: 900 },
    });
    c.run('ceiling.setEdge', { ceilingId, a: island, b: 'base', edge: 'led' });
    c.run('ceiling.setWallEdge', { ceilingId, wallId: southWall(c), edge: 'curtain' });
    c.run('ceiling.create', { roomId: hall, clearHeight: 2550, typeId: 'po5' });
    c.run('ceiling.create', { roomId: bath, clearHeight: 2500, typeId: 'po2' });
    sectionAt(c, 1350);
  },
};
