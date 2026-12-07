// Testovací scény k připomínkám uživatele k výkresu obkladu (2026-12-07): A rozpiska úprav se vzorky,
// B posun počátku spárořezu, C volné dělení plochy stěny. Data vymyšlená.
import { originSnaps } from '../room-elevation/origin-snaps.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import type { Sample, SampleContext } from './types.ts';
import { TILE_DRAWING_SCENE } from './scenes-vykres-obkladu.ts';

/** Koupelna z ukázky Výkres obkladu s víc druhy úprav: modrá mozaika, metro, béžová malba. */
export function richBath(c: SampleContext) {
  TILE_DRAWING_SCENE.build(c);
  const bath = Object.values(c.model.rooms).find((r) => r.name === 'Koupelna');
  if (!bath) throw new Error('Chybí koupelna');
  const [blue] = c.run('material.create', {
    name: 'Mozaika skleněná modrá',
    category: 'Ostatní',
    color: '#6d9ccc',
    hatchId: 'hatch.bez-srafy',
  });
  const [mosaic] = c.run('coveringType.create', {
    name: 'Mozaika 50×50 modrá',
    kind: 'tiling',
    materialId: blue,
    tile: { width: 50, height: 50, joint: 2, jointColor: '#f4f4f4', align: 'corner' },
  });
  const [metro] = c.run('coveringType.create', {
    name: 'Obklad metro 200×100',
    kind: 'tiling',
    materialId: 'mat-cov-tile-white',
    tile: { width: 200, height: 100, joint: 2, jointColor: '#a8a8a8', align: 'center', bond: 'half' },
  });
  const panels = elevationPanels(c.model, bath, null, 25).filter((p) => p.wallId);
  const face = (i: number) => {
    const p = panels[i];
    if (!p?.wallId || !p.side) throw new Error('Chybí stěna');
    return { roomId: bath.id, wallId: p.wallId, side: p.side };
  };
  // A: sprcha – mozaika až ke stropu; B: metro do 1 500, nad ním béžová malba; ostatní podle místnosti.
  c.run('covering.setZone', { ...face(0), index: 1, typeId: mosaic });
  c.run('covering.setZone', { ...face(0), index: 2, typeId: mosaic });
  c.run('covering.setZone', { ...face(1), index: 1, typeId: metro, top: 1500 });
  c.run('covering.setZone', { ...face(1), index: 2, typeId: 'cov-paint-beige' });
  return { bath, mosaic: mosaic as string, metro: metro as string, face };
}

export const TILE_LEGEND_SCENE: Sample = {
  key: 'rozpiska-obkladu',
  title: 'Výkres obkladu – rozpiska úprav se vzorky',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna s pěti druhy úprav: stěna A modrá mozaika 50×50 až ke stropu, stěna B obklad metro 200×100 ' +
    'na půl do 1 500 a nad ním béžová malba, ostatní obklad 300×600 do 2 100 a bílá malba, sokl, dlažba. ' +
    'Zkus: Obsah → Projekt → Výkresy obkladu → rozvinutý pohled a sjeď pod kresbu – rozpiska má mezi ' +
    'řádky mezeru, u každé úpravy číslo a čtvereček se vzorkem přesně jako na stěně (barva a zmenšený ' +
    'spárořez s vazbou), pak formát, spáru, plochu v pohledu a kusy (celé, řezané, úzké řezy). V hrubé ' +
    'podrobnosti mají vzorky jen barvu. Velikost čtverečku a mezeru řádků nastaví příkaz ' +
    'display.setPaperSizes (legendSwatch, legendRowGap).',
  build(c) {
    richBath(c);
  },
};

export const TILE_ORIGIN_SCENE: Sample = {
  key: 'pocatek-sparorezu',
  title: 'Posun počátku spárořezu – úchyt, přichycení, Posunout počátek',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna z ukázky Výkres obkladu; otevři Obsah → Projekt → Výkresy obkladu → rozvinutý pohled. ' +
    'Počátek spárořezu má každá obkládaná ' +
    'stěna jako modrý kroužek s křížem (vidět v každé podrobnosti); najeď na něj – stavový řádek dole ' +
    'řekne, co dělat. Táhni ho: přichytí se na roh stěny, střed stěny, osu a hranu okna, parapet a hranu ' +
    'zóny (čárkované vodítko a popisek „osa otvoru × hrana zóny · 1 200 / 100 od rohu“), Alt volně. Nebo ' +
    'dole v liště „Posunout počátek“ a klikni na bod. Ctrl+Z vrátí jedním krokem. V půdorysu: klik do ' +
    'koupelny, křížek dlažby jde táhnout s přichytáváním, v info boxu Spárořez › Posunout počátek → klik ' +
    'na bod (např. osa dveří). Stěna s oknem tu už má počátek na ose okna nad soklem.',
  build(c) {
    TILE_DRAWING_SCENE.build(c);
    const bath = Object.values(c.model.rooms).find((r) => r.name === 'Koupelna');
    if (!bath) return;
    const p = elevationPanels(c.model, bath, null, 25).find((x) => x.openings.some((o) => o.v0 > 1000));
    if (!p?.wallId || !p.side) return;
    const axis = originSnaps(bath, p).u.find((x) => x.label === 'osa otvoru');
    const where = { roomId: bath.id, place: 'wall', wallId: p.wallId, side: p.side };
    if (axis) c.run('covering.setOrigin', { ...where, at: { x: axis.value, y: 100 } });
  },
};

export const TILE_FEEDBACK_SCENES: readonly Sample[] = [TILE_ORIGIN_SCENE, TILE_LEGEND_SCENE];
