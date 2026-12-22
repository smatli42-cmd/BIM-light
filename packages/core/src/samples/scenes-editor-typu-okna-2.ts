// Testovací scéna 2. části Editoru typů oken a dveří (docs/maketa-editor-typu.md, varianta A): stejné typy jako
// `editor-typu-okna`, navíc kusy téhož typu s vlastním parapetem, stavem, zrcadlením a zateplením – aby šlo zkusit
// výběr více kusů s různými hodnotami. Jen příkazy.
import type { Id } from '../ids/index.ts';
import { EDITOR_TYPU_OKNA } from './scenes-editor-typu-okna.ts';
import type { Sample, SampleContext } from './types.ts';

/** Kusy typu podle značky v pořadí, jak je scéna vložila. */
const pieces = (c: SampleContext, mark: string): Id[] => {
  const type = Object.values(c.model.windowTypes).find((t) => t.mark === mark);
  return Object.values(c.model.openings).flatMap((o) => (o.fill?.typeId === type?.id ? [o.id] : []));
};

export const EDITOR_TYPU_OKNA_2: Sample = {
  key: 'editor-typu-okna-2',
  title: 'Editor typů oken 2 – členění v náhledu a nový info panel',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Potřebuje přepínač editor-typu-okna-2. 1) Vyber okno O2: panel vlevo má nahoře obrázek, najeď na Parapet – ' +
    'řez ukáže míru oranžově. 2) Upravit typ… ▸ Členění a otevírání: nad obrázkem jsou nástroje. Sloupek + klik do pole ' +
    'ho rozdělí, sloupek chyť a táhni (přichytí se na osu, třetinu, stejná pole), kótu dílu přepiš. 3) Klikni na křídlo ' +
    'a vyber otevírání obrázkem; Zvenku je zrcadlově. 4) Dveře D2: Příčka udělá nadsvětlík. 5) Vyber víc oken O1 – ' +
    'každé má jiný parapet, stav nebo stranu: „— různé —“ se nezapíše. 6) Nástroj Okno: typ s obrázkem, parapet a stav ' +
    'nových kusů. 7) Střešní okno O9: spodní hrana a Do pole mezi krokve.',
  build(c) {
    EDITOR_TYPU_OKNA.build(c);
    const [, mirrored, raised, existing] = pieces(c, 'O1');
    c.run('opening.flipFill', { openingIds: [mirrored], hand: true });
    c.run('opening.update', { openingIds: [raised], sill: 1200 });
    c.run('opening.update', { openingIds: [existing], status: 'existing' });
    c.run('opening.setInsulationOverlap', { openingIds: [existing], overlap: 0 });
  },
};
