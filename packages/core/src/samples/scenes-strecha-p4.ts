// Scéna k ploché střeše P4 (STAV-plocha-strecha): vymyšlený přízemní dům 24 × 8 m, na něm dvě ploché střechy
// ze vzorů knihovny – terasa na terčích (vyrovnávací vrstva) a extenzivní zelená střecha s kačírkovým pásem.
// Každá s jednou vpustí, Řez A přes obě vpusti. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const FLAT_ROOF_P4_SCENE: Sample = {
  key: 'plocha-strecha-p4',
  title: 'Plochá střecha P4 – terasa na terčích a zelená střecha s kačírkovým pásem',
  kind: 'scena',
  date: '2026-12-17',
  description:
    'S přepínačem ?flags=plocha-strecha-p4. Zkus: 1) Obsah → Řezy → Řez A: vlevo terasa – spádový beton ' +
    'klínem k vpusti, terče opačně, dlažba vodorovně; vpravo zelená střecha se spádem. 2) Podlaží Střecha: ' +
    'u zelené střechy šrafovaný kačírkový pás 500 mm podél okraje. 3) Klikni na zelenou střechu: v sekci Spád ' +
    'pole Kačírkový pás – změň na 800 nebo 0. 4) Klikni na terasu: Vyrovnávací vrstva 30–150 mm; spád 3 % → ' +
    'Kontrola podlaží hlásí, že terče nestačí. 5) Editor typů › Ze vzoru: načti další skladbu (obrácená, ' +
    'intenzivní zelená); u vrstvy Proměnná vrstva Stálá / Spádová / Vyrovnávací. 6) 3D: dlažba terasy rovná.',
  build(c) {
    c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(24000, 8000),
    });
    const [terraceType] = c.run('slabType.load', { key: 'flat-terrace-pedestals' });
    const [greenType] = c.run('slabType.load', { key: 'flat-green-extensive' });
    const [storeyId] = c.run('storey.create', { name: 'Střecha', elevation: 3300, height: 1000 });
    if (!storeyId) return;
    const slab = (typeId: string | undefined, x: number) =>
      c.run('slab.create', {
        storeyId,
        typeId,
        rect: { a: vec(x, -150), b: vec(x + 12150, 8150) },
        topOffset: 0,
      })[0];
    const terrace = slab(terraceType, -150);
    const green = slab(greenType, 12000);
    if (!terrace || !green) return;
    c.run('drain.place', { slabId: terrace, points: [vec(6000, 4000)] });
    c.run('drain.place', { slabId: green, points: [vec(18000, 4000)] });
    c.run('slab.setEdgeStrip', { slabId: green, width: 500 });
    c.run('section.create', { start: vec(-1500, 4000), end: vec(25500, 4000), scale: 50 });
  },
};
