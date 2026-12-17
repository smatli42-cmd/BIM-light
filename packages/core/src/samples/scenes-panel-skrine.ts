// Panel editoru skříně var. A a společný rámeček editorů R7 (navrh-revize-rozhrani R7, přepínač
// rozhrani-editory): podkrovní pokoj se skříňkou K1 ze schválené makety (pár dvířek a tři zásuvky, rámová
// čela, sokl, lišta vlevo) a se šatní skříní A20 – ať panel ukáže všechny skupiny s obrázky a souhrny.
import { vec } from '../geometry/index.ts';
import { attic, cabinetAt, wardrobe } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

/** Skříňka K1 ze schválené makety panelu. */
function mockCabinet(c: SampleContext) {
  const [id] = cabinetAt(c, vec(600, 2500), {
    ...{ width: 1000, height: 900, depth: 450, plinth: 80 },
    mark: 'K1',
    name: 'Skříňka',
  });
  if (!id) return;
  const run = (name: string, p: Record<string, unknown>) => c.run(name, { cabinetId: id, ...p });
  const handle = { kind: 'bar' };
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 2 });
  run('cabinet.setSpace', { path: [0], front: 'doors', shelves: 3, handle });
  run('cabinet.setSpace', { path: [1], front: 'drawers', drawers: 3, handle });
  for (const i of [0, 1]) run('cabinet.setFrontStyle', { path: [i], template: 'ramove-dub' });
  run('cabinet.setCorpus', { fillers: { left: 30 } });
}

export const CABINET_PANEL_SCENE: Sample = {
  key: 'panel-skrine',
  title: 'Panel editoru skříně (R7 A) – skupiny s obrázky, společný rámeček editorů',
  kind: 'scena',
  date: '2026-12-17',
  description:
    'Skříňka K1 u levé a šatní skříň A20 u pravé štítové zdi. S přepínačem rozhrani-editory: klik na skříň › ' +
    'Otevřít editor – Vlastnosti nahradí panel se skupinami (Rozměry, Sokl, Vnitřek, Čela, Vzhled čel, Dolištování, Materiály, Podrobnosti), každá ' +
    's obrázkem a souhrnem, volby jsou dlaždice s kresbou a názvem; klik do obrázku vybere přihrádku stejně jako ve výkresu. Nahoře Výkres atypu ' +
    'a Další ▾. Editor 2D, razítko, editor okna a značka předmětu mají stejné záhlaví nebo patičku s Hotovo.',
  build(c) {
    attic(c);
    mockCabinet(c);
    wardrobe(c);
  },
};
