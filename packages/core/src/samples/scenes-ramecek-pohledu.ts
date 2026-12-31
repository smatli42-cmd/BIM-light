// Testovací scéna – Rámeček uloženého pohledu (pokyn uživatele 2026-12-31): vlevo pracovní okno, vpravo uložený pohled;
// v Pohledech je i kopie řezu, fasáda a 3D pohled. Jen příkazy, míry vymyšlené.
import { VIEW_CONTROLS_SCENE } from './scenes-pohledy-upravy.ts';
import type { Sample } from './types.ts';

export const SAVED_FRAME_SCENE: Sample = {
  key: 'ramecek-pohledu',
  title: 'Rámeček uloženého pohledu',
  kind: 'scena',
  date: '2026-12-31',
  beside: 'Výkres 1.NP',
  description:
    'Vlevo pracovní okno 1.NP, vpravo uložený pohled „Výkres 1.NP“ se světlým rámečkem a štítkem. Zkus: klikni ' +
    'do pravého okna a ve Vrstvách skryj Nábytek – změní se jen pravé okno. Klik na štítek vrátí okno do ' +
    'pracovního okna. V Obsah › Pohledy otevři Řez A (2) a 3D pohled – rámeček mají taky; Řez A z Obsah › Projekt ne.',
  build(c) {
    VIEW_CONTROLS_SCENE.build(c);
    const [cut] = c.run('section.create', {
      ...{ kind: 'section', name: 'Řez A', start: { x: 4000, y: -1500 }, end: { x: 4000, y: 7500 } },
    });
    c.run('organizer.addView', { source: { kind: 'section', id: cut }, copy: true });
    const box = Object.keys(c.model.views3d)[0];
    if (box) c.run('organizer.addView', { source: { kind: 'view3d', id: box }, copy: true });
  },
};
