// Scéna podhledu popsaného slovy (návrh podhledů P11): obývák z makety se stolem, linkou a základním podhledem, na
// kterém se zkouší věta z makety.
import type { Sample } from './types.ts';
import { flat, tableAndKitchen } from './scenes-podhledy.ts';

export const CEILING_WORDS: Sample = {
  key: 'podhledy-slovy',
  title: 'Podhledy: popsat slovy',
  description:
    'Obývací pokoj se stolem a kuchyňskou linkou, podhled má zatím jednu výšku +2,650. Klikni na podhled a na kartě ' +
    'Přidat zvol Popsat slovy: AI z věty navrhne pás s LED, sníženinu nad linkou, ostrůvek nad stolem a záclonový ' +
    'kaslík. Potřebuje klíč z okna AI, nebo připojenou AI. Celý návrh vrátí jedno Zpět.',
  kind: 'scena',
  date: '2026-12-29',
  build(c) {
    const { living, north } = flat(c);
    tableAndKitchen(c, north);
    c.run('ceiling.create', { roomId: living, clearHeight: 2650 });
  },
};
