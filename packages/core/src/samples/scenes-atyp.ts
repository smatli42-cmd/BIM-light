// Testovací scéna výkresu skříně (STAV-nabytek 82): skříň A14 podle vzoru výkresu uživatele (3a) a její výkres kusu –
// půdorys, čelo s řetězovými kótami, bok, řez – a legenda dílců.
import { vec } from '../geometry/index.ts';
import { pieceViewIds } from '../piece-drawing/names.ts';
import { cabinetLegendDef } from '../schedule/source-cabinets.ts';
import { attic, cabinetAt } from './scenes-nabytek.ts';
import type { Sample } from './types.ts';

export const ATYP_SCENE: Sample = {
  key: 'atyp',
  title: 'Výkres skříně v podkroví – půdorys, čelo, řez a legenda',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'Skříň A14 (820 × 1500 × 280, sokl 80, dvě police, dvoukřídlá dvířka) u štítové zdi podkroví a její výkres ' +
    'kusu (Obsah › Výkresy kusů): půdorys, čelo s kótami po dílcích a „1/2“ u dvířek, bok a řez – jen skříň, bez ' +
    'okolí. Vedle „A14 – legenda“ s dílci této skříně.',
  build(c) {
    attic(c);
    const [id] = cabinetAt(c, vec(600, 2500), {
      width: 820,
      height: 1500,
      depth: 280,
      plinth: 80,
      shelves: 2,
      doors: 2,
      mark: 'A14',
      name: 'Úložná skříň',
    });
    c.run('pieceDrawing.create', { targetId: id });
    const front = pieceViewIds(c.model, id as string).front;
    if (front) c.run('cabinet.setViewChains', { sectionId: front, chains: true });
    c.run('schedule.create', { ...cabinetLegendDef('A14 – legenda'), filter: { cabinetIds: [id] } });
  },
};
