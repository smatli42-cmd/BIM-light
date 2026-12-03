// Testovací scéna k opravě z revize (08-1, 2026-12-03): schodiště ve skupině – propojená kopie vedle
// a kopie na 2.NP; zábradlí a otvor ve stropě jdou se schodištěm.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const GROUP_STAIR_SCENE: Sample = {
  key: 'skupiny-schodiste',
  title: 'Skupiny – schodiště ve skupině: úprava, smazání, kopie na podlaží (oprava z revize 08-1)',
  kind: 'scena',
  date: '2026-12-03',
  description:
    'Tři podlaží se stropy; rovné schodiště se zábradlím je skupina „Schodiště SCH1“, vpravo její propojená ' +
    'kopie a třetí instance na 2.NP (Kopie na podlaží). Zkus: 1) Klik na schodiště vybere skupinu (info box: ' +
    'propojená, 3 instance). 2) Tab vybere jen schodiště – změň v info boxu šířku ramene: změní se ve všech ' +
    'třech instancích a v každé zůstane jedno schodiště, jedno zábradlí a jeden otvor ve stropě (dřív při ' +
    'každé úpravě přibylo další schodiště přes sebe). 3) 2.NP: třetí instance patří 2.NP, její otvor je ve ' +
    'stropě nad 2.NP. 4) Vyber skupinu vpravo a Del – zmizí schodiště, zábradlí i otvor ve stropě. ' +
    "5) Konzole: __bim.query('model.integrity', {}) – kontrola celistvosti modelu, ok: true.",
  build(c) {
    rect(c, 'Zdivo 300', 14000, 4000);
    const storeys = [
      c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 })[0] ?? '',
      c.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 })[0] ?? '',
    ];
    for (const storeyId of storeys)
      c.run('slab.create', {
        storeyId,
        typeId: c.slabType('ŽB strop 250'),
        rect: { a: vec(0, 0), b: vec(14000, 4000) },
        topOffset: 0,
      });
    const [stairId] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(900, 900),
      width: 1000,
      railings: 'left',
    });
    const [groupId] = c.run('group.create', { memberIds: [stairId], name: 'Schodiště SCH1' });
    c.run('group.copy', { groupId, vector: { x: 7000, y: 0 } });
    c.run('group.copyToStoreys', { groupId, storeyIds: [storeys[0]] });
  },
};
