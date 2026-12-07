// Testovací scény etapy K4 – oblouky (navrh-schodiste-ai-2 tabulka etap K4): točité schodiště kolem volného
// zrcadla (předvolba curved = jedna zóna po oblouku) a rameno po oblouku navazující přes podestu na přímé
// rameno (stopa po zónách). Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { stairHall } from './scenes-schodiste-ai.ts';
import type { Sample } from './types.ts';

export const STAIR_CURVED_SCENE: Sample = {
  key: 'schodiste-tocite',
  title: 'Schodiště K4 – točité kolem zrcadla (rameno po oblouku)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala 3 400 × 3 400, 1.NP → 2.NP 3 000: točité schodiště doleva, vnitřní poloměr 400, šířka 900, středový ' +
    'úhel z počtu stupňů (b na výstupní čáře 400 mm od vnějšího okraje). Zkus: 1) Půdorys – hrany stupňů na ' +
    'paprscích ze středu, výstupní čára po kružnici s kroužkem a šipkou, zlom od zrcadla ven; 2.NP celé plně. ' +
    '2) 3D – klínové stupně s podhledem. 3) Info box › Kontrola: 2h + b a nejužší stupeň u zrcadla. 4) Nástroj ' +
    'Schodiště › Předvolba › Točité – vnitřní poloměr a úhel. 5) AI: stair.createPreset {shape: "curved", ' +
    'radius, sweep}.',
  build(c) {
    stairHall(c, { length: 3400, width: 3400, height: 3000 });
    // Střed oblouku ve středu haly: nástup 850 vpravo od středu, výstup směrem +y, točí se doleva.
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'curved',
      origin: vec(1700 + 850, 1700),
      direction: 90,
      turn: 'left',
      width: 900,
      radius: 400,
      railings: 'right',
    });
  },
};

export const STAIR_ARC_FLIGHT_SCENE: Sample = {
  key: 'schodiste-oblouk-rameno',
  title: 'Schodiště K4 – přímé rameno, podesta a rameno po oblouku (stopa po zónách)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Přímé rameno 1 000 × 2 400 podél osy y, podesta 1 000 × 1 000 a za ní rameno po oblouku o 90° doprava ' +
    '(vnitřní poloměr 600, střed pod podestou). Stupně se rozdělí mezi ramena podle délek výstupních čar, b po tětivě. Zkus: ' +
    '1) Půdorys – popis n × h × b u obou ramen. 2) stair.get – zóna 3 má arc {center, sweep: −90}. 3) Vyber ' +
    'schodiště a Zrcadlit (F) – oblouk se otočí doleva.',
  build(c) {
    stairHall(c, { length: 4400, width: 4400, height: 3000 });
    c.run('stair.create', {
      storeyId: c.storeyId,
      footprint: [
        { kind: 'flight', left: [vec(300, 300), vec(300, 2700)], right: [vec(1300, 300), vec(1300, 2700)] },
        { kind: 'landing', outline: [vec(300, 2700), vec(1300, 2700), vec(1300, 3700), vec(300, 3700)] },
        {
          kind: 'flight',
          left: [vec(1300, 3700), vec(1300, 3700)],
          right: [vec(1300, 2700), vec(1300, 2700)],
          arc: { center: vec(1300, 2100), sweep: -90 },
        },
      ],
      railings: 'both',
    });
  },
};

export const STAIR_K4A_SCENES: readonly Sample[] = [STAIR_CURVED_SCENE, STAIR_ARC_FLIGHT_SCENE];
