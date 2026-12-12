// Knihovna povrchů: dřevo (fasády, podlahy a terasy), beton, zdivo a obklady z cihel.
import { ambientcg, make, polyhaven } from './make.ts';
import type { Appearance } from '../types.ts';

const fasady = make('drevo-fasady');
const podlahy = make('drevo-podlahy');
const beton = make('beton');
const zdivo = make('zdivo');

export const DREVO_BETON_ZDIVO: readonly Appearance[] = [
  fasady('modrin-prkna-svisle', 'Modřín – prkna svisle 140', '#b5814a', 'prkna-140', {
    texture: ambientcg('WoodSiding008'),
  }),
  fasady('smrk-prkna-vodorovne', 'Smrk – prkna vodorovně 140', '#d2b07a', 'prkna-140-vodorovne'),
  fasady('thermowood-palubky', 'Thermowood – palubky svisle 96', '#8a5a35', 'palubky-96'),
  fasady('modrin-late', 'Modřín – latě 40 s mezerou 20', '#a8743f', 'late-40'),
  fasady('opalene-drevo', 'Opálené dřevo – prkna svisle 140', '#2b2724', 'prkna-140'),
  podlahy('terasa-modrin', 'Terasová prkna – modřín 145', '#a66d3b', 'terasova-prkna-145', {
    texture: polyhaven('brown_planks_09'),
  }),
  podlahy('terasa-wpc', 'Terasová prkna – WPC šedá 145', '#6e6a64', 'terasova-prkna-145'),
  podlahy('parkety-dub', 'Parkety dub lamelové 70 × 490', '#c49a6c', 'parkety-70', {
    texture: ambientcg('WoodFloor051'),
  }),
  podlahy('prkna-dub', 'Podlahová prkna dub 180', '#b88b5a', 'podlahova-prkna-180'),
  podlahy('osb', 'Deska OSB 2500 × 1250', '#c9a46b', 'desky-2500'),
  podlahy('preklizka', 'Překližka bříza 2500 × 1250', '#dcc39a', 'desky-2500', {
    texture: ambientcg('Wood089'),
  }),
  beton('bedneni-system', 'Pohledový beton – systémové bednění 2700 × 1350', '#a7a7a2', 'bedneni-system'),
  beton('bedneni-prkenne', 'Pohledový beton – prkenné bednění 100', '#9c9c96', 'bedneni-prkenne'),
  beton('beton-hladky', 'Beton hladký', '#b3b3ae', null, { texture: ambientcg('Concrete034') }),
  beton('beton-antracit', 'Beton probarvený antracit', '#4a4c4e', null),
  beton('betonove-desky', 'Betonové desky 1200 × 600', '#9fa09b', 'dlazba-1200'),
  zdivo('cihla-cervena', 'Lícová cihla červená 240 × 71 na půl', '#a44a32', 'cihelny-obklad', {
    texture: ambientcg('Bricks097'),
  }),
  zdivo('cihla-zluta', 'Lícová cihla žlutá 240 × 71 na třetinu', '#d2b26c', 'cihly-tretina'),
  zdivo('cihla-antracit', 'Lícová cihla antracit 250 × 65 na půl', '#3e3b3a', 'cihly-250'),
  zdivo('cihla-strih', 'Cihelný obklad 240 × 71 na střih', '#b5654a', 'cihly-strih'),
  zdivo('cihla-bila', 'Cihelné pásky bílé 240 × 71 na půl', '#e8e2d6', 'cihelny-obklad'),
];
