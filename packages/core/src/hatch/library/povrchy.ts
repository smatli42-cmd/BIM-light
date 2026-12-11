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
  // Formáty knihovny povrchů (navrh-povrchove-srafy 4.6): rozměry z veřejných údajů výrobců jako fakta.
  h(53, 'hatch.late-40', 'Latě 40 s mezerou 20 svisle', model(tileModule(40, 4000, 20, 'third'))),
  h(54, 'hatch.parkety-70', 'Parkety lamelové 70 × 490', model(tileModule(490, 70, 0, 'third'))),
  h(55, 'hatch.podlahova-prkna-180', 'Podlahová prkna 180', model(tileModule(2000, 180, 0, 'third'))),
  h(56, 'hatch.desky-2500', 'Desky 2500 × 1250', model(tileModule(2500, 1250, 3))),
  h(57, 'hatch.bedneni-system', 'Bednění systémové 2700 × 1350', model(tileModule(2700, 1350, 0))),
  h(58, 'hatch.bedneni-prkenne', 'Bednění prkenné 100', model(tileModule(3000, 100, 0, 'third'))),
  h(59, 'hatch.cihly-tretina', 'Cihly 240 × 71 na třetinu', model(tileModule(240, 71, 10, 'third'))),
  h(60, 'hatch.cihly-strih', 'Cihly 240 × 71 na střih', model(tileModule(240, 71, 10))),
  h(61, 'hatch.cihly-250', 'Cihly 250 × 65 na půl', model(tileModule(250, 65, 12, 'half'))),
  h(62, 'hatch.omitka-zrnita', 'Omítka zrnitá', {
    units: 'model',
    families: [lines(0, 24, [3, 21]), lines(0, 24, [3, 21], 0, 12)],
  }),
  h(63, 'hatch.dlazba-1200', 'Dlažba 1200 × 600', model(tileModule(1200, 600, 2))),
  h(64, 'hatch.mozaika-25', 'Mozaika 25 × 25', model(tileModule(25, 25, 2))),
  h(65, 'hatch.zamkova-200', 'Zámková dlažba 200 × 100', model(tileModule(200, 100, 3, 'half'))),
  h(66, 'hatch.obklad-600', 'Obklad 600 × 300', model(tileModule(600, 300, 2))),
  h(67, 'hatch.obklad-200', 'Obklad 200 × 200', model(tileModule(200, 200, 2))),
  h(68, 'hatch.obklad-metro', 'Obklad metro 150 × 75 na půl', model(tileModule(150, 75, 2, 'half'))),
  h(
    69,
    'hatch.kamen-kvadry',
    'Kamenné kvádry 600 × 300 na třetinu',
    model(tileModule(600, 300, 10, 'third')),
  ),
  h(70, 'hatch.kamen-desky', 'Kamenné desky 600 × 400 na půl', model(tileModule(600, 400, 5, 'half'))),
  h(71, 'hatch.bobrovka', 'Krytina – bobrovka 180 × 150', model(tileModule(180, 150, 0, 'half'))),
  h(72, 'hatch.sindel', 'Krytina – šindel 333 × 143', model(tileModule(333, 143, 0, 'half'))),
  h(73, 'hatch.kazety-1000', 'Kazety 1000 × 500', model(tileModule(1000, 500, 10))),
  h(74, 'hatch.tvarnice-190', 'Skleněné tvárnice 190 × 190', model(tileModule(190, 190, 10))),
  h(75, 'hatch.travnik', 'Trávník', {
    units: 'model',
    families: [lines(90, 60, [30, 90]), lines(90, 60, [30, 90], 0, 30)],
  }),
  h(76, 'hatch.sterk-povrch', 'Štěrk – povrch', {
    units: 'model',
    families: [lines(0, 40, [8, 32]), lines(0, 40, [8, 32], 0, 20), lines(60, 40, [6, 34])],
  }),
];
