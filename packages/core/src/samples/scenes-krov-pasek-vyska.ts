// Testovací scéna k pokynu uživatele 2026-11-30: „rozměry pásku budou určovány výškou spodní hrany pásku
// napojené na sloupek od podlahy a úhlem“. Domek se stojatou stolicí z generátoru (pásky u každého sloupku
// z nastavení krovu – výška napojení 1700, 45°), jeden pásek upravený ručně (1400 mm, 55°) a podélný řez po
// vaznici, ve kterém jsou pásky vidět v pravé velikosti. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Beam } from '../beam/types.ts';
import { KROV_STOLICE2 } from './scenes-krov-stolice2.ts';
import type { Sample, SampleContext } from './types.ts';

const beams = (c: SampleContext, role: string) =>
  Object.values(c.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);

/** Podélný řez v ose vaznice (o 1 m za její konce). */
function purlinSection(c: SampleContext, p: Beam) {
  const d = { x: p.end.x - p.start.x, y: p.end.y - p.start.y };
  const l = Math.hypot(d.x, d.y) || 1;
  const k = 1000 / l;
  c.run('section.create', {
    start: vec(p.start.x - d.x * k, p.start.y - d.y * k),
    end: vec(p.end.x + d.x * k, p.end.y + d.y * k),
    name: 'Řez B – po vaznici',
  });
}

export const KROV_PASEK_VYSKA: Sample = {
  key: 'krov-pasek-vyska',
  title: 'Krov – pásek zadaný výškou napojení na sloupek od podlahy a úhlem',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Stojatá stolice z generátoru s pásky u každého sloupku (výška spodní hrany pásku na líci sloupku 1700 mm ' +
    'od podlahy, 45°); jeden pásek upravený ručně na 1400 mm a 55°. Zkus: 1) Obsah → Řezy → Řez B – po vaznici: ' +
    'pásky v pravé velikosti. 2) Klikni na pásek → info box Pásek: „Výška napojení na sloupek od podlahy“ a úhel, ' +
    'náhled s kótou výšky od podlahy; pod ním vzdálenost spoje a délka (výsledek). Zadej 2600 – pásek by vaznici ' +
    'nezasáhl, příkaz se odmítne a zobrazí se upozornění. 3) Vyber střechu → Krov → Nastavení krovu… → záložka ' +
    'Vaznice: „Pásky u sloupků“, výška napojení a úhel pro všechny pásky. 4) Nástroj Trám (J), role Pásek: ' +
    'výška a úhel v info boxu, klik na sloupek a vaznici.',
  build(c) {
    KROV_STOLICE2.build(c);
    const roofId = Object.values(c.model.roofFrames)[0]?.roofId;
    if (roofId) c.run('roofFrame.update', { roofId, braceHeight: 1700, braceAngle: 45 });
    const one = beams(c, 'brace')[0];
    if (one) c.run('beam.setBrace', { beamIds: [one.id], footHeight: 1400, angle: 55 });
    const purlin = one?.endCut?.kind === 'element' ? c.model.elements[one.endCut.elementId] : undefined;
    if (purlin?.category === 'beam') purlinSection(c, purlin);
  },
};
