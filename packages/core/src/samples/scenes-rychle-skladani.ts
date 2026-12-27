// Testovací scéna rychlého skládání skříně (pokyn uživatele 2026-12-27): prázdná skříň, do které se klikáním na
// ikony přidávají příčky a police, a vedle hotová skříň složená stejnými příkazy. Data vymyšlená.
import { vec } from '../geometry/index.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

const SIZE = { width: 2000, height: 2200, depth: 600, plinth: 80, shelves: 0, doors: 0 };

/** O něco širší než prázdná (stejné skříně by sdílely označení): čtyři stejné sloupce, ve třech dvě police, v posledním šatní tyč. */
function finished(c: SampleContext) {
  const [cabinetId] = cabinetAt(c, vec(4300, 4700), {
    ...SIZE,
    width: 2100,
    mark: 'R2',
    name: 'Skříň složená klikáním',
  });
  const step = (kind: string, times: number, paths?: number[][]) => {
    for (let i = 0; i < times; i++) c.run('cabinet.stepInside', { cabinetId, kind, ...(paths && { paths }) });
  };
  step('divider', 3);
  step('shelf', 2, [[0], [1], [2]]);
  step('rail', 1, [[3]]);
}

export const QUICK_BUILD_SCENE: Sample = {
  key: 'rychle-skladani',
  title: 'Rychlé skládání skříně klikáním na ikony',
  kind: 'scena',
  date: '2026-12-27',
  description:
    'Vlevo prázdná skříň R1, vpravo R2 složená stejnými kroky. Dvojklikem na R1 otevři editor a klikni třikrát na ' +
    'ikonu Příčka (v úzké paletě nebo Přidat › Vnitřek): vzniknou čtyři stejné přihrádky. Stejně fungují pevná ' +
    'a nastavitelná police. Ctrl nebo Shift + klik, nebo malé − u ikony, jednu ubere. Zaměřovač u ikony ' +
    'umístí věc myší na přesné místo.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(6000, 0), vec(6000, 5000), vec(0, 5000)],
      closed: true,
    });
    cabinetAt(c, vec(1500, 4700), { ...SIZE, mark: 'R1', name: 'Prázdná skříň' });
    finished(c);
  },
};
