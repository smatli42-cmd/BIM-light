// Testovací scéna – přesah střechy P3 (STAV-strechy P3, přepínač strechy-p3): sedlová střecha 10 × 6 m
// a valbová střecha na půdorysu L (nároží a úžlabí), obě typu R1 40° s přesahem 600, podbitím, čelním
// prknem a půlkruhovým žlabem. Výkaz střech (plochy rovin po zónách) a klempířské prvky (délky hran),
// řez okapem sedlové střechy.
import { vec } from '../geometry/index.ts';
import { ROOF_LINES_SCHEDULE, ROOF_PLANES_SCHEDULE } from '../schedule/index.ts';
import type { Sample, SampleContext } from './types.ts';

export const ROOF_P3_SCENE: Sample = {
  key: 'strechy-p3',
  title: 'Výkaz střech, klempířské prvky, čelní prkno a žlab',
  kind: 'scena',
  date: '2026-12-17',
  description:
    'S přepínačem ?flags=strechy-p3. Vlevo sedlová střecha 10 × 6 m, vpravo valba na půdorysu L; obě R1 40°, ' +
    'přesah 600, podbití, čelní prkno 24 × 200 a půlkruhový žlab 125 na okapech. Zkus: 1) Obsah → Výkazy → ' +
    '„Výkaz střech“: u každé roviny celá plocha, hlavní plocha nad stavbou, přesah a podbití (m²). ' +
    '2) „Klempířské prvky“: délky okapů (žlab), štítů (závětrná lišta), hřebene, nároží a úžlabí. ' +
    '3) Obsah → Řezy → Řez okapy: žlab a prkno na konci přesahu. 4) &3d: žlab a prkno po okapech, v rozích ' +
    'valby na pokos. 5) Půdorys: obrys žlabu čárkovaně (nad rovinou řezu).',
  build(c) {
    const r1 = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
    c.run('roofType.setOverhang', { typeId: r1, eave: {}, gable: {} });
    c.run('roofType.setEdgeProfiles', { typeId: r1, fascia: {}, gutter: {} });
    walls(c, [vec(0, 0), vec(10000, 0), vec(10000, 6000), vec(0, 6000)]);
    c.run('roof.create', {
      storeyId: c.storeyId,
      typeId: r1,
      fromWalls: { point: vec(5000, 3000) },
      shape: 'gable',
      slope: 40,
      overhang: 600,
    });
    const l = [vec(14000, 0), vec(24000, 0), vec(24000, 4000), vec(18000, 4000), vec(18000, 10000)];
    walls(c, [...l, vec(14000, 10000)]);
    c.run('roof.create', {
      storeyId: c.storeyId,
      typeId: r1,
      fromWalls: { point: vec(15000, 2000) },
      shape: 'hip',
      slope: 40,
      overhang: 600,
    });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', { start: vec(5000, -2500), end: vec(5000, 8500), styleId, name: 'Řez okapy' });
    c.run('schedule.create', { ...ROOF_PLANES_SCHEDULE });
    c.run('schedule.create', { ...ROOF_LINES_SCHEDULE });
  },
};

/** Obvodové zdi 465 po uzavřeném obrysu. */
function walls(c: SampleContext, points: ReturnType<typeof vec>[]) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Obvodová zateplená 465'),
    points,
    closed: true,
  });
}
