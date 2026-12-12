// Scéna k ploché střeše P2 (STAV-plocha-strecha): vymyšlený přízemní dům 12 × 8 m s plochou střechou na
// atice – hrany střechy navázané na vnitřní líc atiky, hydroizolace vytažená po líci, oplechování koruny,
// Řez A přes vpusti napříč atikou. Jen příkazy.
import { vec } from '../geometry/index.ts';
import { parapetRoof } from '../parapet/recipe.ts';
import type { Sample } from './types.ts';

export const PARAPET_SCENE: Sample = {
  key: 'atika',
  title: 'Plochá střecha s atikou – vytažení hydroizolace a oplechování',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'S přepínači ?flags=atika,plocha-strecha. Zkus: 1) Obsah → Řezy → Řez A: u obou atik hydroizolace ' +
    'vytažená 150 mm nad štěrk, na koruně plech se spádem do střechy a okapními nosy. 2) Podlaží Střecha: ' +
    'obrys oplechování 50 mm za líci atiky. 3) Klikni na atiku: sekce Oplechování koruny – přesahy, spád, ' +
    'materiál; „Atika nad střechou“. 4) Výška atiky 550 (Výška a úroveň): v sekci se objeví varování ' +
    '„Atika je jen … nad povrchem“, totéž Kontrola podlaží. 5) Editor typů › Plochá střecha S1: Vytažení ' +
    'hydroizolace 300 → řez se změní; Pochozí → varování o zábradlí 1000 mm. 6) Posuň atiku – hrana střechy ' +
    'jde s ní. 7) 3D: plech na koruně.',
  build(c) {
    const r = parapetRoof(c);
    c.run('wall.setCoping', { wallIds: [...r.wallIds], coping: {} });
    c.run('planLevelDim.create', { storeyId: r.roofStoreyId, point: vec(300, 300) });
    c.run('section.create', { start: vec(-1500, 4000), end: vec(13500, 4000), scale: 25 });
  },
};
