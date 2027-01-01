// Testovací scéna – složit zpět na vikýř (docs/navrh-podkrovi-detaily.md 4): dva odpojené vikýře, vlevo beze změny, vpravo
// s pravou bočnicí z jiného typu stěny. Jen příkazy z registru, vymyšlený dům.
import { twoDormers } from './scenes-okap-vikyre.ts';
import type { Sample } from './types.ts';

export const DORMER_COMPOSE_SCENE: Sample = {
  key: 'slozit-vikyr',
  title: 'Složit zpět na vikýř – dva odpojené vikýře, pravý s jinou bočnicí',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Oba vikýře jsou odpojené, jejich stěny a střechy jsou samostatné. Zkus: 1) Vyber čelo levého vikýře → info box › ' +
    'Složit zpět na vikýř: vrátí se panel Vikýř s šířkou 3 400 a výškou čela 2 700. 2) Totéž u pravého: bočnice z ' +
    'jiného typu zůstane, jak je. 3) Zpět, smaž levou bočnici a zkus to znovu: program napíše, co chybí.',
  build(c) {
    const { dormers } = twoDormers(c, [{}, { flatCeiling: true }], 1200);
    const right = Object.values(c.model.elements).find(
      (e) => e.generator?.generatorId === dormers[1] && e.generator?.key === 'cheekB',
    );
    c.run('dormer.detach', { dormerIds: dormers });
    c.run('wall.setType', { wallIds: [right?.id], typeId: c.type('Zdivo 300') });
  },
};
