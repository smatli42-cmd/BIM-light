// Testovací scéna výkresu atypu N2a (STAV-nabytek 82): skříň A14 podle vzoru výkresu uživatele (3a) a její
// pohledy atypu – půdorys s výřezem, pohled A se siluetou a řetězovými kótami, řez B, legenda.
import { vec } from '../geometry/index.ts';
import { attic, cabinetAt } from './scenes-nabytek.ts';
import type { Sample } from './types.ts';

export const ATYP_SCENE: Sample = {
  key: 'atyp',
  title: 'Výkres atypu skříně N2a – půdorys s výřezem, pohled A, řez B, legenda, silueta',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'Skříň A14 (820 × 1500 × 280, sokl 80, dvě police, dvoukřídlá dvířka) u štítové zdi podkroví a její výkres ' +
    'atypu ve složce Atypy: „A14 – půdorys“ (výřez 1 : 25 se značkami A a B), „A14 – pohled A“ (čelo se ' +
    'siluetou člověka, kóty po dílcích a „1/2“ u dvířek), „A14 – řez B“ a „A14 – legenda“. Zkus (?flags=' +
    'nabytek-atyp): vyber řez A – v info boxu Kóty skříní po dílcích; v editoru skříně tlačítko Výkres atypu.',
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
    c.run('cabinet.createDrawingViews', { cabinetId: id });
    const front = c.model.cabinets?.[id as string]?.drawing?.frontId;
    if (front) c.run('cabinet.setViewChains', { sectionId: front, chains: true });
  },
};
