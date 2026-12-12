// Scéna k ploché střeše P3 (STAV-plocha-strecha): vymyšlený přízemní dům 12 × 8 m s plochou střechou na
// atice – dva typy vpustí, pojistný přepad v západní atice, ruční úžlabí a hřbet, vpusť V2 schválně jen
// 700 mm od atiky (kontrola to hlásí). Jen příkazy.
import { vec } from '../geometry/index.ts';
import { parapetRoof } from '../parapet/recipe.ts';
import type { Sample } from './types.ts';

export const DRAINAGE_SCENE: Sample = {
  key: 'odvodneni',
  title: 'Plochá střecha – typy vpustí, pojistný přepad, úžlabí a kontrola odvodnění',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'S přepínačem ?flags=odvodneni. Zkus: 1) Podlaží Střecha, klikni do střechy: sekce Spád – typy V1 / V2, ' +
    'dělicí čáry, přepady a varování „Vpusť V2 je 700 mm od atiky“. 2) Posuň vpusť V2 dál od atiky (nebo ' +
    'ji smaž) – varování zmizí, bez přepadu by se objevilo „Jen 1 vpusť“. 3) Úžlabí / kontraspád / hřbet: ' +
    'dvěma kliky nakresli čáru – šipky, hřbety a úžlabí se přepočtou. 4) Osadit přepad… klik k atice: chrlič ' +
    'se šipkou ven. 5) Obsah → Výkazy → Výpis vpustí: V1 a V2 s počty. 6) Kontrola podlaží ukáže totéž.',
  build(c) {
    const r = parapetRoof(c);
    c.run('wall.setCoping', { wallIds: [...r.wallIds], coping: {} });
    const [v1] = c.run('drainType.create', { name: 'V1', kind: 'double', diameter: 100 });
    const [v2] = c.run('drainType.create', { name: 'V2', kind: 'heated', diameter: 125 });
    const drains = Object.values(c.model.drains).filter((d) => d.hostId === r.slabId);
    c.run('drain.update', { drainIds: [drains[0]?.id], typeId: v1 });
    c.run('drain.update', { drainIds: [drains[1]?.id], typeId: v2 });
    c.run('drain.move', { drainIds: [drains[1]?.id], vector: vec(2300, 0) });
    c.run('scupper.place', { wallId: r.wallIds[3] });
    c.run('slab.addDrainageLine', {
      slabId: r.slabId,
      kind: 'valley',
      a: vec(3000, 4000),
      b: vec(3000, 7000),
      slope: 1,
    });
    c.run('slab.addDrainageLine', {
      slabId: r.slabId,
      kind: 'ridge',
      a: vec(7000, 6500),
      b: vec(7000, 7700),
    });
    c.run('section.create', { start: vec(-1500, 4000), end: vec(13500, 4000), scale: 25 });
  },
};
