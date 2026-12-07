// Testovací scény etapy K4b (navrh-schodiste-ai-2 tabulka etap K4, část 2.7 vřetenové, E14): vřetenové
// schodiště předvolbou (typ se skladbou Vřetenové – vřeteno + klínové stupnice), vřetenové přes 450° ve vysokém
// podlaží a díly skladby na zabíhavém rameni a po oblouku (fronta K2-2). Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { stairHall } from './scenes-schodiste-ai.ts';
import type { Sample } from './types.ts';

export const STAIR_SPIRAL_SCENE: Sample = {
  key: 'schodiste-vretenove',
  title: 'Schodiště K4 – vřetenové (vřeteno Ø 160, klínové stupnice)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala 2 400 × 2 400, 1.NP → 2.NP 3 000: vřetenové schodiště doleva kolem vřetena ve středu haly, šířka 900. ' +
    'Předvolba sama založí typ „Vřetenové“ (vřeteno Ø 160 + dřevěné stupnice 50, pravidla pro vedlejší ' +
    'schodiště) a úhel spočítá tak, aby vyšla podchodná výška. Zkus: 1) Půdorys – kruh vřetena, klínové stupně, ' +
    'výstupní čára po kružnici. 2) 3D – vřeteno nad poslední stupeň. 3) Info box › Skladba – díl Vřeteno ' +
    '(průměr, přesah). 4) Kontrola – vřeteno a vnitřní poloměr. 5) AI: stair.createPreset {shape: "spiral"}.',
  build(c) {
    stairHall(c, { length: 2400, width: 2400, height: 3000 });
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'spiral',
      origin: vec(1200 + 530, 1200),
      direction: 90,
      turn: 'left',
      width: 900,
      railings: 'right',
    });
  },
};

export const STAIR_SPIRAL_450_SCENE: Sample = {
  key: 'schodiste-vretenove-450',
  title: 'Schodiště K4 – vřetenové přes 450° ve vysokém podlaží (podchodná výška nad sebou)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala 3 600 × 3 600, výška podlaží 4 200: vřetenové doprava o 450° (zkouška E14). Stupně se v půdorysu ' +
    'kryjí – vyšší část nad rovinou řezu je čárkovaně. Zkus: 1) Kontrola – podchodná výška nad stupněm, nad ' +
    'kterým leží stupeň o otáčku výš; 21 stupňů v jednom rameni ohlásí (nejvýš 18). 2) Úchop konce oblouku – úhel jde přes 360° (nejvýš dvě otáčky). ' +
    '3) stair.setFootprint {zone: 1, sweep: 600} – podchodná výška nevyjde, kontrola ji ohlásí.',
  build(c) {
    stairHall(c, { length: 3600, width: 3600, height: 4200 });
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'spiral',
      origin: vec(1800 - 530, 1800),
      direction: 90,
      turn: 'right',
      width: 900,
      sweep: 450,
      railings: 'left',
    });
  },
};

export const STAIR_WINDER_PARTS_SCENE: Sample = {
  key: 'schodiste-oblouk-skladba',
  title: 'Schodiště K4 – díly skladby na zabíhavém rameni a po oblouku (pásy, obklad)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Vlevo schodiště do L se zabíhavými stupni se skladbou „Dva středové pásy“ (ocelové pásy pod stupni po ' +
    'úsecích, dřevěné stupnice), vpravo točité se skladbou „ŽB deska s obkladem“ (šroubový podhled, obklad ' +
    'stupnic a čel). Zkus: 1) 3D – pásy po šroubovici z rovných plošek. 2) Info box › Skladba – změň tloušťku ' +
    'pásu nebo materiál stupnice, 3D se přepočítá. 3) Řez přes oblouk – průřez po materiálech.',
  build(c) {
    stairHall(c, { length: 6000, width: 3600, height: 3000 });
    const [l = ''] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'L-winders',
      origin: vec(800, 300),
      direction: 90,
      turn: 'right',
      width: 1000,
      railings: 'left',
    });
    c.run('stair.setAssembly', { stairId: l, from: 'stredove-pasy' });
    const [a = ''] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'curved',
      origin: vec(4400 + 850, 1800),
      direction: 90,
      turn: 'left',
      width: 900,
      radius: 400,
      railings: 'right',
    });
    c.run('stair.setAssembly', { stairId: a, from: 'zb-deska-obklad' });
  },
};

export const STAIR_AI_ROUND_HALL: Sample = {
  key: 'schodiste-ai-hala-ctverec',
  title: 'Schodiště K4 – čtvercová hala 4 000 × 4 000 pro točité a vřetenové s AI',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Prázdná hala 4 000 × 4 000 mezi líci zdiva, 1.NP → 2.NP 3 000, ŽB strop 250, dveře vpravo dole. Zkus ' +
    's mostem k AI: „udělej točité schodiště kolem zrcadla uprostřed haly“, nebo „do levého horního rohu dej ' +
    'vřetenové schodiště doprava“.',
  build(c) {
    stairHall(c, { length: 4000, width: 4000, height: 3000 });
  },
};

export const STAIR_K4B_SCENES: readonly Sample[] = [
  STAIR_AI_ROUND_HALL,
  STAIR_SPIRAL_SCENE,
  STAIR_SPIRAL_450_SCENE,
  STAIR_WINDER_PARTS_SCENE,
];
