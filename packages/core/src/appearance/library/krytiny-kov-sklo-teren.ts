// Knihovna povrchů: střešní krytiny, kov, sklo, terén a zeleň.
import { ambientcg, make } from './make.ts';
import type { Appearance } from '../types.ts';

const krytiny = make('krytiny');
const kov = make('kov');
const sklo = make('sklo');
const teren = make('teren');

export const KRYTINY_KOV_SKLO_TEREN: readonly Appearance[] = [
  krytiny('taska-palena', 'Pálená taška červená 300 × 330', '#a4472c', 'taska', {
    texture: ambientcg('RoofingTiles013A'),
  }),
  krytiny('taska-betonova', 'Betonová taška antracit 300 × 330', '#3c3f41', 'taska'),
  krytiny('bobrovka', 'Bobrovka pálená 180 × 150', '#b0573a', 'bobrovka'),
  krytiny('falc-antracit', 'Plech na stojatou drážku 500 antracit', '#383e42', 'plech-falc-500', {
    colorRef: 'RAL 7016',
  }),
  krytiny('falc-zinek', 'Titanzinek na stojatou drážku 500', '#8e9396', 'plech-falc-500'),
  krytiny('trapez', 'Trapézový plech 200', '#a5a8a6', 'trapez-200', {
    colorRef: 'RAL 9006',
    texture: ambientcg('CorrugatedSteel009'),
  }),
  krytiny('sindel', 'Asfaltový šindel 333 × 143 černý', '#2e2e30', 'sindel'),
  kov('nerez', 'Nerez kartáčovaná', '#b9bbbd', null, { texture: ambientcg('Metal009') }),
  kov('corten', 'Corten – kazety 1000 × 500', '#7b4a2c', 'kazety-1000'),
  kov('hlinik-kazety', 'Hliníkové kazety 1000 × 500 stříbrné', '#a5a8a6', 'kazety-1000', {
    colorRef: 'RAL 9006',
  }),
  kov('med-falc', 'Měď – stojatá drážka 500', '#b0703f', 'plech-falc-500'),
  sklo('sklo-cire', 'Sklo čiré', '#cfe3e8', null),
  sklo('sklo-mlecne', 'Sklo mléčné', '#e8eeee', null),
  sklo('luxfery', 'Skleněné tvárnice 190 × 190', '#d4e6ea', 'tvarnice-190'),
  teren('travnik', 'Trávník', '#6f9a45', 'travnik', { texture: ambientcg('Grass001') }),
  teren('sterk', 'Štěrk šedý', '#a29f98', 'sterk-povrch', { texture: ambientcg('Ground110') }),
  teren('kacirek', 'Kačírek', '#c4b9a5', 'sterk-povrch'),
  teren('zamkova-dlazba', 'Zámková dlažba 200 × 100 šedá', '#8f8e8a', 'zamkova-200', {
    texture: ambientcg('PavingStones036'),
  }),
  teren('mulc', 'Mulčovací kůra', '#5b4232', null),
];
