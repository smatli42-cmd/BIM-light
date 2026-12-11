// Testovací scéna střešních oken (návrh střešních oken, E1, schváleno 2026-12-11): podkroví domku 10 × 8 m
// se sedlovou střechou 45° a krovem (krokve po 1 m). Do jižní roviny dvě kyvná okna 78/118 přichycená
// doprostřed pole mezi krokvemi a výklopně-kyvné 114/118, které se mezi krokve nevejde – krov dostane výměny.
// Do severní roviny výlez 55/78. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { SPAN } from './krov-frame.ts';
import type { Sample, SampleContext } from './types.ts';
import { attic } from './scenes-vikyr.ts';

function place(c: SampleContext, roofId: string, x: number, y: number, template: string, fit: boolean) {
  c.run('roofWindow.place', { roofId, point: vec(x, y), template, sill: 1100, fitRafters: fit });
}

export const ROOF_WINDOWS_SCENE: Sample = {
  key: 'stresni-okna',
  title: 'Střešní okna – kyvná mezi krokvemi, výklopně-kyvné s výměnou, výlez',
  kind: 'scena',
  date: '2026-12-11',
  description:
    'Podkroví se sedlovou střechou 45° a krovem. Jižní rovina: dvě kyvná okna 78/118 mezi krokvemi ' +
    '(spodní hrana 1100 nad podlahou, horní nad 1850) a výklopně-kyvné 114/118 s výměnami v krovu; severní rovina: výlez ' +
    '55/78. Funkce je za přepínačem &flags=stresni-okna. Zkus: 1) Půdorys: rám okna čárkovaně (nad řezem), ' +
    'úhlopříčky a popis O01 / 78/118 / SH 1100. 2) Vyber okno – info box › Střešní okno: typ, výška spodní ' +
    'hrany, ukotvení, Do pole mezi krokve. 3) Změň sklon střechy (info box střechy) – okno drží výšku spodní ' +
    'hrany. 4) Přidej &3d: otvor kolmo ke střeše, nahoře vodorovné a dole svislé ostění, rám okna nad krytinou. ' +
    '5) Nástroj Střešní okno (Střecha ▸ Střešní okno) – klik do roviny střechy.',
  build(c) {
    const roofId = attic(c);
    c.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000, spacing: 1000 });
    place(c, roofId, 2500, 1500, 'stresni-kyvne-78x118', true);
    place(c, roofId, 7500, 1500, 'stresni-kyvne-78x118', true);
    place(c, roofId, 5000, 1500, 'stresni-vyklopne-114x118', false);
    place(c, roofId, 7000, SPAN - 1500, 'stresni-vylez-55x78', true);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', {
      start: vec(5000, -2500),
      end: vec(5000, SPAN + 2500),
      styleId,
      name: 'Řez střešním oknem',
    });
  },
};
