// Knihovna šraf, skupina povrchy: modelové šrafy (povrchová šrafa materiálu, docs/navrh-povrchove-srafy.md
// 4.1). Rozměry v mm SKUTEČNOSTI; osa u = vodorovně po ploše (u stěny po líci, u střechy podél okapu),
// v = nahoru / po spádu. Dílec počítá spárořez (`tileLayout`), rodiny čar ořízne `clip-line.ts`.
import { entry, lines, tileModule, type Hatch } from '../types.ts';

const h = entry('povrchy');
const model = (module: Hatch['module']): Partial<Hatch> => ({
  units: 'model',
  ...(module ? { module } : {}),
});

export const POVRCHY: readonly Hatch[] = [
  h(41, 'hatch.prkna-140', 'Prkna 140 svisle', model(tileModule(140, 4000, 0, 'third'))),
  h(42, 'hatch.prkna-140-vodorovne', 'Prkna 140 vodorovně', model(tileModule(4000, 140, 0, 'third'))),
  h(43, 'hatch.palubky-96', 'Palubky 96 svisle', model(tileModule(96, 3000, 0, 'third'))),
  h(44, 'hatch.terasova-prkna-145', 'Terasová prkna 145', model(tileModule(4000, 145, 7, 'third'))),
  h(45, 'hatch.dlazba-300', 'Dlažba 300 × 300', model(tileModule(300, 300, 3))),
  h(46, 'hatch.dlazba-600', 'Dlažba 600 × 600', model(tileModule(600, 600, 3))),
  h(47, 'hatch.dlazba-600x300', 'Dlažba 600 × 300 na půl', model(tileModule(600, 300, 3, 'half'))),
  h(48, 'hatch.cihelny-obklad', 'Cihelný obklad 240 × 71', model(tileModule(240, 71, 10, 'half'))),
  h(49, 'hatch.fasadni-desky', 'Fasádní desky 1200 × 600', model(tileModule(1200, 600, 8))),
  h(50, 'hatch.taska', 'Krytina – taška 300 × 330', model(tileModule(300, 330, 0, 'half'))),
  h(51, 'hatch.plech-falc-500', 'Plech falcovaný 500', { units: 'model', families: [lines(90, 500)] }),
  h(52, 'hatch.trapez-200', 'Trapézový plech 200', {
    units: 'model',
    families: [lines(90, 200), lines(90, 200, [], 0, 60)],
  }),
];
