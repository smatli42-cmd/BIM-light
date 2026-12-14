// Testovací scéna k výkresu obkladu (rozvinutý pohled místnosti, prvky stavby 9; 2026-12-07).
import { vec } from '../geometry/index.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const TILE_DRAWING_SCENE: Sample = {
  key: 'vykres-obkladu',
  title: 'Výkres obkladu – rozvinutý pohled koupelny se spárořezem',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna 2,4 × 2,1 m s oknem a dveřmi: sokl z dlažby do 100 mm, obklad 300×600 do 2 100 mm, nad ním ' +
    'malba, dlažba 600×600 na střed. Zkus: Obsah → Projekt → Výkresy obkladu → „Koupelna – rozvinutý pohled“ ' +
    '(nebo klik do koupelny → info box Povrchy → Výkres obkladu). Pohledy A–D jsou stěny zevnitř po směru ' +
    'hodin od severní, pod nimi dlažba a legenda; kóty výšek zón, otvorů a délek. Úzké řezy jsou zvýrazněné ' +
    'červeně – táhni křížek s kroužkem (počátek spárořezu) a řezy se hned přepočítají, Ctrl+Z vrátí jedním ' +
    'krokem. V záhlaví okna podrobnost (hrubá = zóny a kóty, jemná = rozměry řezů) a měřítko 1:25. ' +
    'Druhý výkres je jen příčka se dveřmi.',
  build(c) {
    const sid = c.storeyId;
    const [top, , , left] = rect(c, 'Obvodová zateplená 465', 4000, 2100);
    const partition = c.line(vec(2400, 0), vec(2400, 2100), {
      typeId: c.type('Příčka 125'),
      referenceLine: 'axis',
    });
    c.run('opening.create', { wallId: partition, offset: 600, width: 700, height: 1970, sill: 0 });
    c.run('opening.create', { wallId: top, offset: 700, width: 900, height: 600, sill: 1500 });
    c.run('opening.create', { wallId: left, offset: 1000, width: 600, height: 600, sill: 1500 });
    const [bath] = c.run('room.create', { storeyId: sid, point: vec(1200, 1000), name: 'Koupelna' });
    c.run('covering.setZones', {
      roomId: bath,
      zones: [
        { typeId: 'cov-skirting-tiles', top: 100 },
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('covering.assign', { roomId: bath, place: 'floor', typeId: 'cov-floor-tiles-600' });
    c.run('covering.assign', { roomId: bath, place: 'ceiling', typeId: 'cov-ceiling-sdk' });
    c.run('roomElevation.create', { roomId: bath });
    // Druhý výkres jen na příčku se dveřmi (strana, kterou příčka koupelnu ohraničuje).
    const room = c.model.rooms[bath as string];
    const wall = room && elevationPanels(c.model, room, null, 25).find((p) => p.wallId === partition);
    if (wall) c.run('roomElevation.create', { roomId: bath, wallId: partition, side: wall.side });
  },
};

/** Oprava R1207-5: výkres příčky, jejíž příčka byla smazána a nakreslena znovu (nové id). */
export const TILE_DRAWING_ORPHAN_SCENE: Sample = {
  key: 'vykres-bez-steny',
  title: 'Výkres obkladu bez své stěny – přesměrovat nebo smazat',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna z ukázky Výkres obkladu, ale příčka se dveřmi byla smazána a nakreslena znovu (je to nová stěna). ' +
    'Výkres příčky zůstal (jako v Revitu). Zkus: Obsah → Projekt → Výkresy obkladu → druhý výkres – nad ' +
    'kresbou je lišta: Přesměrovat na stěnu… (vyber novou příčku), Celá místnost, nebo Smazat výkres; Ctrl+Z ' +
    'vrátí. Výkres celé místnosti lištu nemá.',
  build(c) {
    TILE_DRAWING_SCENE.build(c);
    const partition = Object.values(c.model.elements).find(
      (e) => e.category === 'wall' && e.path.start.x === 2400 && e.path.end.x === 2400,
    );
    if (!partition || partition.category !== 'wall') return;
    c.run('selection.delete', { wallIds: [partition.id] });
    c.line(vec(2400, 0), vec(2400, 2100), { typeId: c.type('Příčka 125'), referenceLine: 'axis' });
  },
};

/**
 * Úpravy povrchů v pohledu na stěnu (návrh pohled-steny-edit, 2026-12-07): obklad místnosti do celé řady,
 * jižní stěna = sprcha obložená až ke stropu (vlastní zóny), samostatný výkres sprchy.
 */
export const WALL_VIEW_EDIT_SCENE: Sample = {
  key: 'pohled-steny-edit',
  title: 'Povrchy v pohledu na stěnu – výška obkladu tažením, štětec, sprcha do stropu',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna z ukázky Výkres obkladu: obklad celé místnosti končí celou druhou řadou (1 302 mm), stěna se ' +
    'sprchou má vlastní zóny – obklad až ke stropu (v okně hvězdička u označení). Zkus: Obsah → Projekt → ' +
    'Výkresy obkladu → rozvinutý pohled. Táhni vodorovnou hranici obkladu – přichytí se na celé řady, ' +
    'parapet a nadpraží (popisek u kurzoru), Alt volně; mění celou místnost, Ctrl nebo přepínač „Stěna“ ' +
    'dole jen tu stěnu. Klik do pásu ho vybere (info box › Povrchy › Zóna: typ, výška, Rozdělit, Sloučit). ' +
    'V liště dole klikni na typ (štětec) a klikej do pásů, nebo typ přetáhni na pás; Esc štětec vypne. ' +
    'Každá úprava je jeden krok Ctrl+Z; „Sjednotit“ v info boxu vrátí stěny k místnosti.',
  build(c) {
    TILE_DRAWING_SCENE.build(c);
    const bath = Object.values(c.model.rooms).find((r) => r.name === 'Koupelna');
    if (!bath) return;
    c.run('covering.setZone', { roomId: bath.id, index: 1, top: 1302 });
    const south = elevationPanels(c.model, bath, null, 25).find((p) => {
      const w = p.wallId ? c.model.elements[p.wallId] : undefined;
      return w?.category === 'wall' && w.path.start.y === w.path.end.y && w.path.start.y < 100;
    });
    if (!south?.wallId) return;
    const where = { roomId: bath.id, wallId: south.wallId, side: south.side };
    c.run('covering.setZone', { ...where, index: 2, typeId: 'cov-tiling-300x600' });
    c.run('roomElevation.create', {
      roomId: bath.id,
      wallId: south.wallId,
      side: south.side,
      name: 'Sprcha',
    });
  },
};

/** Fronta PR1210-1 a PR1210-2: orientační půdorys se značkami stěn a výřezy, které jdou táhnout. */
export const TILE_DRAWING_KEY_PLAN_SCENE: Sample = {
  key: 'obklad-vyrezy',
  title: 'Výkres obkladu – orientační půdorys se značkami stěn a volné rozmístění výřezů',
  kind: 'scena',
  date: '2026-12-10',
  description:
    'Místnost 1.02 (6 × 5 m) s krátkou příčkou u severní stěny, obklad do 1 500 mm a malba. Zkus: Obsah → ' +
    'Projekt → Výkresy obkladu → „1.02 Místnost – rozvinutý pohled“. Vlevo od pohledů je orientační půdorys: ' +
    'šedé stěny, u každého líce písmeno A–H stejné jako nadpis „Pohled …“ (na příčce B, C, D – obě strany ' +
    'a čelo), uprostřed razítko místnosti. Pohledy, podlaha, strop, legenda i půdorys jsou výřezy: najeď na ' +
    'nadpis nebo kóty pohledu (čárkovaný rámeček) a táhni, legendu a půdorys táhni kdekoli. Ctrl+Z vrátí ' +
    'posun; „Rozmístit znovu automaticky“ v záhlaví okna vrátí výchozí rozmístění.',
  build(c) {
    rect(c, 'Zdivo 300', 6000, 5000);
    c.line(vec(4000, 5000), vec(4000, 3200), { typeId: c.type('Příčka 125') });
    const [roomId] = c.run('room.create', {
      storeyId: c.storeyId,
      point: vec(2000, 2000),
      name: 'Místnost',
      number: '1.02',
    });
    c.run('covering.setZones', {
      roomId,
      zones: [
        { typeId: 'cov-skirting-tiles', top: 100 },
        { typeId: 'cov-tiling-300x600', top: 1500 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('covering.assign', { roomId, place: 'floor', typeId: 'cov-floor-tiles-600' });
    c.run('roomElevation.create', { roomId });
  },
};

/** VO4 (připomínka uživatele 2026-12-14): pohledy výkresu obkladu jde odebrat a vrátit, víc výkresů místnosti. */
export const TILE_DRAWING_PICK_VIEWS_SCENE: Sample = {
  key: 'vyber-pohledu',
  title: 'Výkres obkladu – odebrat pohledy z výkresu, druhý samostatný výkres',
  kind: 'scena',
  date: '2026-12-14',
  description:
    'Koupelna z ukázky Výkres obkladu. Ve výkresu „Koupelna – rozvinutý pohled“ jsou odebrané pohled B ' +
    'a podlaha: C a D se posunuly doleva, strop je na místě podlahy, v orientačním půdorysu chybí písmeno B ' +
    'a legenda počítá jen viditelné pohledy. Zkus: klikni na nadpis pohledu (nebo do legendy, půdorysu) – ' +
    'nabídka Odebrat z výkresu (nebo Delete); v záhlaví okna Skryté pohledy (2) vrátí pohled jednotlivě ' +
    'nebo všechny, Ctrl+Z vrátí každý krok. Druhý výkres „… (2)“ je úplný – založilo ho info box místnosti › ' +
    'Povrchy › + Nový výkres obkladu.',
  build(c) {
    TILE_DRAWING_SCENE.build(c);
    const e = Object.values(c.model.roomElevations).find((x) => x.face === null);
    const room = e && c.model.rooms[e.roomId];
    if (!e || !room) return;
    const b = elevationPanels(c.model, room, null, e.scale).filter((p) => p.place === 'wall')[1];
    c.run('roomElevation.update', { roomElevationId: e.id, hidden: [b?.key ?? '', 'floor'] });
    c.run('roomElevation.create', { roomId: room.id });
  },
};
