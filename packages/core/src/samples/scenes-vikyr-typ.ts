// Testovací scéna typu vikýře (etapa 1 návrhu vikýře, 2026-12-01): půdní vestavba s průběžnou nadezdívkou,
// dva typy vikýře – výchozí „Pultový – dřevěná rámová stěna“ (čelo v líci fasády, nadezdívka pod čelem se
// přeruší sama) a „Pultový – plech“ (střecha vikýře s plechovou krytinou R2) v ploše zadní
// roviny. Rohy čela a bočnic jsou uložená napojení. Jen příkazy z registru (vymyšlený domek 10 × 8 m).
import { vec } from '../geometry/index.ts';
import { SPAN } from './krov-frame.ts';
import { attic } from './scenes-vikyr.ts';
import type { Sample } from './types.ts';

export const DORMER_TYPE_SCENE: Sample = {
  key: 'vikyr-typ',
  title: 'Typ vikýře – skladby čela, bočnic a střechy, napojené rohy, přerušená nadezdívka',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Dva vikýře dvou typů. Zkus: 1) Přibliž roh čela a bočnice v půdorysu – vrstvy rámové stěny (omítka, ' +
    'EPS, OSB, vata, sádrokarton) se v rohu potkají podle priorit. 2) Nadezdívka pod předním vikýřem je ' +
    'přerušená otvorem v šířce čela – posuň vikýř úchytem nebo změň šířku, otvor jde s ním. 3) Vyber ' +
    'stěnu vikýře → info box › Vikýř › Typ vikýře: přepni V1 / V2; Upravit typ vikýře… otevře Editor ' +
    'typů › Vikýře. 4) V editoru změň typ stěny bočnic nebo střechu (Jako hlavní střecha / R2) – přestaví ' +
    'se všechny vikýře typu. 5) Obsah → Řezy → Řez vikýřem: skladba čela a střechy vikýře.',
  build(c) {
    const roofId = attic(c);
    c.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000, status: 'existing' });
    c.run('dormer.create', {
      roofId,
      edge: 0,
      along: 5000,
      front: 'facade',
      eaveDistance: 0,
      width: 3400,
      frontHeight: 2600,
      slope: 15,
      window: { count: 2 },
    });
    const sheet = Object.values(c.model.roofTypes).find((t) => t.mark === 'R2')?.id ?? null;
    const [typeId] = c.run('dormerType.create', { name: 'Pultový – plech', roofTypeId: sheet });
    c.run('dormer.create', {
      roofId,
      typeId,
      point: vec(5000, SPAN - 1200),
      width: 2000,
      frontHeight: 1600,
      window: { template: 'okno-1k' },
    });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', {
      start: vec(4100, -2500),
      end: vec(4100, SPAN + 2500),
      styleId,
      name: 'Řez vikýřem',
    });
  },
};
