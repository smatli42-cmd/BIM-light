// Testovací scéna – jen střechy vikýře (hlášení uživatele 2026-12-01: „nejdříve pouze samotnou střechu a z ní
// střechu vikýře s otvorem ve střeše, nic jiného, a budeme ladit“): sedlová střecha 10 × 8 m, 45°, vpředu
// vikýř se střechou na hřeben, vzadu vikýř se zadaným sklonem 15° (potká se s hlavní střechou v ploše).
// Čelo a bočnice se smažou (vikýř si je pamatuje jako smazané), krov ani stěny nejsou. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Vikýř bez stěn: dormer.create a smazání čela a bočnic (wall.delete). */
function dormerRoofOnly(c: SampleContext, p: Record<string, unknown>) {
  const [id] = c.run('dormer.create', { window: false, ...p });
  const walls = Object.values(c.model.elements)
    .filter((e) => e.generator?.generatorId === id && e.category === 'wall')
    .map((e) => e.id);
  c.run('wall.delete', { wallIds: walls });
}

export const DORMER_ROOF_SCENE: Sample = {
  key: 'vikyr-strecha',
  title: 'Vikýř – jen střecha vikýře a otvor v hlavní střeše (na hřeben / sklonem)',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Jen sedlová střecha a dvě střechy vikýře s otvorem v hlavní střeše, bez stěn a krovu. Zkus: 1) Obsah → ' +
    'Řezy → Řez vikýři: vpředu střecha vikýře na hřeben – u hřebene se s protější rovinou spojí jako hřeben ' +
    '(pokos přes všechny vrstvy, žádný klín ani otvor); vzadu (sklon 15°) zlom v ploše hlavní střechy – vrstvy ' +
    'nad izolací pokosem, izolace jedna plocha, hlavní střecha za řezem je vidět. ' +
    '2) Přidej &3d: totéž ve 3D. 3) Vyber střechu vikýře → info box › Vikýř › Střecha vikýře: Na hřeben / ' +
    'Zadaným sklonem, Pod hřebenem o (> 0 = zlom místo hřebene); změň výšku čela – sklon se přepočítá.',
  build(c) {
    const roofTypeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
    const [roofId] = c.run('roof.create', {
      storeyId: c.storeyId,
      typeId: roofTypeId,
      rect: { a: vec(0, 0), b: vec(10000, 8000) },
      shape: 'gable',
      slope: 45,
      refOffset: 800,
    });
    dormerRoofOnly(c, { roofId, edge: 0, along: 5000, eaveDistance: 600, width: 2600, frontHeight: 1800 });
    dormerRoofOnly(c, {
      roofId,
      edge: 2,
      along: 5000,
      eaveDistance: 600,
      width: 2600,
      frontHeight: 1600,
      roofTo: 'slope',
      slope: 15,
    });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', { start: vec(5000, -1500), end: vec(5000, 9500), styleId, name: 'Řez vikýři' });
  },
};
