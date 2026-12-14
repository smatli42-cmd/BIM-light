// Testovací scény k připomínkám uživatele k výkresu obkladu (2026-12-07): A rozpiska úprav se vzorky,
// B posun počátku spárořezu, C volné dělení plochy stěny, doplnění 1–3 (křížek na křížení spár, křížek
// každé části, úzké řezy volitelně). Data vymyšlená.
import { originSnaps } from '../room-elevation/origin-snaps.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import type { Sample, SampleContext } from './types.ts';
import { TILE_DRAWING_SCENE } from './scenes-vykres-obkladu.ts';
import { showerNiche } from './niche.ts';
import { tileLook } from './scene-helpers.ts';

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
    appearanceId: tileLook(c, {
      name: 'Mozaika skleněná modrá 50 × 50',
      color: '#6d9ccc',
      format: { width: 50, height: 50, joint: 2 },
      lineColor: '#f4f4f4',
    }),
    align: 'corner',
  });
  const [metro] = c.run('coveringType.create', {
    name: 'Obklad metro 200×100',
    kind: 'tiling',
    materialId: 'mat-cov-tile-white',
    appearanceId: tileLook(c, {
      name: 'Obklad metro bílý 200 × 100',
      color: '#e6edf0',
      format: { width: 200, height: 100, joint: 2, bond: 'half' },
      lineColor: '#a8a8a8',
    }),
    align: 'center',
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

export const WALL_SPLIT_SCENE: Sample = {
  key: 'deleni-steny',
  title: 'Volné dělení stěny – pruhy každé stěny, svislé dělení, plocha uprostřed',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna, kde má každá stěna jiné dělení: stěna A tři pruhy (sokl, obklad 300×600 do 1 200, malba), ' +
    'stěna B dva pruhy (metro do 1 500, malba) a v koutě sprchy svislé dělení – posledních 900 mm modrá ' +
    'mozaika až ke stropu, stěna C čtverec 600 × 600 mozaiky uprostřed obkladu s vlastním počátkem ' +
    'spárořezu ve středu. Zkus: Obsah → Projekt → Výkresy obkladu → rozvinutý pohled. Dole v liště ' +
    'Dělit svisle / vodorovně / šikmo (klik do dílu = čára přes díl) nebo Plocha (táhni obdélník) – přichytí se na rohy, osu a ' +
    'hrany okna, hrany zón a dílů. Klik do dílu ho vybere (info box › typ, m², rozdělit, sloučit, zrušit ' +
    'dělení), dělicí čáry jdou táhnout, Delete zruší dělení. Díl v koutě drží vzdálenost od rohu i po ' +
    'prodloužení stěny. Pruhy jen jedné stěny: v liště Úpravy › Stěna (nebo Ctrl).',
  build(c) {
    const { bath, mosaic, metro, face } = richBath(c);
    const [a, b, cc] = [face(0), face(1), face(2)];
    c.run('covering.setZones', {
      ...a,
      zones: [
        { typeId: 'cov-skirting-tiles', top: 100 },
        { typeId: 'cov-tiling-300x600', top: 1200 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('covering.setZones', {
      ...b,
      zones: [
        { typeId: metro, top: 1500 },
        { typeId: 'cov-paint-beige', top: null },
      ],
    });
    const len = (f: typeof b) => {
      const p = elevationPanels(c.model, bath, null, 25).find(
        (x) => x.wallId === f.wallId && x.side === f.side,
      );
      return p ? p.box.u1 : 0;
    };
    c.run('covering.addRegion', { ...b, u0: len(b) - 900, u1: len(b), typeId: mosaic });
    const mid = Math.round(len(cc) / 2);
    const [sq] = c.run('covering.addRegion', {
      ...cc,
      u0: mid - 300,
      u1: mid + 300,
      v0: 900,
      v1: 1500,
      typeId: mosaic,
    });
    c.run('covering.setOrigin', { ...cc, place: 'wall', region: sq, at: { x: mid, y: 1200 } });
  },
};

export const TILE_PARTS_SCENE: Sample = {
  key: 'krizek-sparorezu',
  title: 'Křížek na křížení spár a vlastní počátek každé části stěny',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna z ukázky Výkres obkladu; otevři Obsah → Projekt → Výkresy obkladu → rozvinutý pohled. ' +
    'Křížek počátku leží vždy přesně na křížení spár. Každá oddělená část má svůj křížek: sokl, obklad, ' +
    'kus soklu za dveřmi zvlášť (dveře ho rozdělí). Na stěně se dveřmi je křížek soklu za dveřmi už na ' +
    'hraně dveří, sokl před dveřmi má své zarovnání. Táhni kterýkoli křížek – přichytí se k rohu stěny, ' +
    'hraně a ose otvoru, hraně zóny i plochy; ostatní části stojí. Úzké řezy nejsou zvýrazněné; zapneš ' +
    'je v liště okna zaškrtnutím „Úzké řezy“. Spáry přes roh (info box místnosti › Spárořez) části zase ' +
    'navážou do jednoho pásu.',
  build(c) {
    TILE_DRAWING_SCENE.build(c);
    const bath = Object.values(c.model.rooms).find((r) => r.name === 'Koupelna');
    if (!bath) return;
    const p = elevationPanels(c.model, bath, null, 25).find((x) => x.openings.some((o) => o.v0 < 10));
    const door = p?.openings.find((o) => o.v0 < 10);
    if (!p?.wallId || !p.side || !door) return;
    // Sokl za dveřmi (část vpravo od dveří) začíná celou dlaždicí u hrany dveří.
    const where = { roomId: bath.id, place: 'wall', wallId: p.wallId, side: p.side };
    c.run('covering.setOrigin', { ...where, at: { x: door.u1, y: 0 } });
  },
};

export const NICHE_CEILING_SCENE: Sample = {
  key: 'nika-strop',
  title: 'Strop a nika ve výkresu obkladu – výměra malby a obkladu',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna z ukázky Výkres obkladu se stropem v bílé malbě a nikou 600 × 400 (hloubka 100) ve sprše. ' +
    'Otevři Obsah → Projekt → Výkresy obkladu → rozvinutý pohled: ve druhé řadě je vždy strop (i malba ' +
    'bez dlaždic), v rozpisce pod výkresem má malba plochu stěn i stropu dohromady – z ní spočítáš barvu. ' +
    'Nika je ve stěně A vidět se spárořezem svého dna; boky, nadpraží a parapet niky se nekreslí (jsou ' +
    'kolmo k pohledu), ale v rozpisce i ve výkazu úprav (Obsah → Výkazy) jsou započtené. Ve 3D (Shift+F4) ' +
    'je nika obložená ze všech stran.',
  build(c) {
    TILE_DRAWING_SCENE.build(c);
    const bath = Object.values(c.model.rooms).find((r) => r.name === 'Koupelna');
    if (!bath) return;
    c.run('covering.assign', { roomId: bath.id, place: 'ceiling', typeId: 'cov-paint-white' });
    showerNiche(c, bath.id, 0, 900);
  },
};

export const TILE_FEEDBACK_SCENES: readonly Sample[] = [
  NICHE_CEILING_SCENE,
  TILE_PARTS_SCENE,
  WALL_SPLIT_SCENE,
  TILE_ORIGIN_SCENE,
  TILE_LEGEND_SCENE,
];
