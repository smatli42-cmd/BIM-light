// Testovací scéna – vikýř přes celou délku budovy jako jeden prvek (nález z praxe 2026-12-28): valbová střecha
// 28,6 × 19 m ve sklonu 22°, přes delší stranu pultový vikýř 19 310 mm se sklonem 3°, čelo v líci fasády
// a řada devíti oken. Jen příkazy z registru, vymyšlený dům.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

const LENGTH = 28600;
const DEPTH = 19000;
const KNEE = 1000;

export const WIDE_DORMER_SCENE: Sample = {
  key: 'vikyr-siroky',
  title: 'Vikýř přes celou délku budovy – valbová střecha, šířka 19,31 m, devět oken',
  kind: 'scena',
  date: '2026-12-28',
  description:
    'Valbová střecha 28,6 × 19 m, 22°, a jeden pultový vikýř 19 310 mm se sklonem 3°, čelo v líci fasády. ' +
    'Zkus: 1) Vyber čelo → info box › Vikýř: šířku změň na 25 000 – vikýř by přešel přes nároží, program to ' +
    'odmítne a napíše největší šířku. 2) Obsah → Řezy → Řez vikýřem a Řez podél čela. 3) Přidej &3d.',
  build(c) {
    const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } };
    const walls = c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(LENGTH, 0), vec(LENGTH, DEPTH), vec(0, DEPTH), vec(0, 0)],
      closed: true,
      height,
    });
    const [roofId = ''] = c.run('roof.create', {
      storeyId: c.storeyId,
      typeId: Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '',
      rect: { a: vec(0, 0), b: vec(LENGTH, DEPTH) },
      shape: 'hip',
      slope: 22,
      refOffset: KNEE,
    });
    c.run('wall.attachRoof', { wallIds: walls, roofId });
    c.run('dormer.create', {
      roofId,
      edge: 0,
      along: LENGTH / 2,
      front: 'facade',
      eaveDistance: 0,
      width: 19310,
      frontHeight: 2600,
      roofTo: 'slope',
      slope: 3,
      overhangSide: 150,
      window: { count: 9, template: 'okno-2k', sill: 900 },
    });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const x = LENGTH / 2;
    c.run('section.create', {
      start: vec(x, -2500),
      end: vec(x, DEPTH + 2500),
      styleId,
      name: 'Řez vikýřem',
    });
    c.run('section.create', {
      start: vec(-2500, 2500),
      end: vec(LENGTH + 2500, 2500),
      styleId,
      name: 'Řez podél čela',
    });
  },
};
