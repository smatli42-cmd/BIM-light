// Panel editoru skříně var. A a společný rámeček editorů R7 (navrh-revize-rozhrani R7, přepínač
// rozhrani-editory): podkrovní pokoj se šatní skříní A20 – tři přihrádky vedle sebe s dvířky, zásuvkami
// a policemi, ať panel ukáže všechny skupiny s obrázky a souhrny.
import { attic, wardrobe } from './scenes-nabytek.ts';
import type { Sample } from './types.ts';

export const CABINET_PANEL_SCENE: Sample = {
  key: 'panel-skrine',
  title: 'Panel editoru skříně (R7 A) – skupiny s obrázky, společný rámeček editorů',
  kind: 'scena',
  date: '2026-12-17',
  description:
    'Šatní skříň A20 u štítové zdi. S přepínačem rozhrani-editory: klik na skříň › Otevřít editor – vlevo panel ' +
    'se skupinami (Rozměry, Sokl, Vnitřek, Čela, Vzhled čel, Dolištování, Materiály, Podrobnosti), každá ' +
    's obrázkem a souhrnem; klik do obrázku vybere přihrádku stejně jako ve výkresu. Nahoře Výkres atypu ' +
    'a Další ▾. Editor 2D, razítko, editor okna a značka předmětu mají stejné záhlaví nebo patičku s Hotovo.',
  build(c) {
    attic(c);
    wardrobe(c);
  },
};
