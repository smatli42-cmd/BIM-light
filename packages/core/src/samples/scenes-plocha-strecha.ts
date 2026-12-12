// Scéna k ploché střeše P1 (STAV-plocha-strecha): vymyšlený přízemní dům 12 × 8 m s plochou střechou jako
// deskou s funkcí Střecha – spádové klíny EPS (spádová vrstva), dvě vpusti, Řez A přes vpusti. Jen příkazy.
import { vec } from '../geometry/index.ts';
import { flatRoofType } from '../flat-roof/recipe.ts';
import type { Sample } from './types.ts';

export const FLAT_ROOF_SCENE: Sample = {
  key: 'plocha-strecha',
  title: 'Plochá střecha – spád ke dvěma vpustem (deska s funkcí Střecha)',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'S přepínačem ?flags=plocha-strecha. Zkus: 1) Podlaží Střecha: šipky „2 %“ v každé ploše, hřbet mezi ' +
    'vpustmi a úžlabí čárkovaně, vpusti kroužkem. 2) Klikni na střechu: v info boxu sekce Spád – změň spád ' +
    'na 3 %, druh na rovinu (pultový) a zpět, nejmenší tloušťku klínů. 3) Osadit vpusť… a klikni do střechy: ' +
    'jehlany se přepočtou; vpusť smaž v seznamu. 4) Obsah → Řezy → Řez A: klíny EPS s proměnnou tloušťkou, ' +
    'štěrk šikmo, ŽB rovně. 5) 3D: skloněný povrch s hřbetem. 6) Výšková kóta v rohu střechy ukáže výšku ' +
    'povrchu v tom bodě. 7) Editor typů › Plochá střecha S1: u vrstvy EPS „Spádová vrstva“.',
  build(c) {
    c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(12000, 8000),
    });
    const typeId = flatRoofType(c);
    const [storeyId] = c.run('storey.create', { name: 'Střecha', elevation: 3300, height: 1000 });
    // Horní líc v nejnižším místě: spodek desky (omítka 10 + ŽB 250 + EPS 100 + štěrk 50) na +3,300.
    const [slabId] = c.run('slab.create', {
      storeyId,
      typeId,
      rect: { a: vec(-150, -150), b: vec(12150, 8150) },
      topOffset: 410,
    });
    if (!slabId || !storeyId) return;
    c.run('drain.place', { slabId, points: [vec(3000, 4000), vec(9000, 4000)] });
    c.run('planLevelDim.create', { storeyId, point: vec(300, 300) });
    c.run('planLevelDim.create', { storeyId, point: vec(3000, 4000) });
    c.run('section.create', { start: vec(-1500, 4000), end: vec(13500, 4000), scale: 50 });
  },
};
