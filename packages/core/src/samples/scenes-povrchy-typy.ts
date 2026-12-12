// Testovací scéna k typům úprav povrchů (prvky stavby 9; 2026-12-07): koupelna s dlažbou na střih pod 45°,
// obkladem na půl s ostěním okna a kazetovým podhledem; typy založené příkazy okna typů úprav.
import { vec } from '../geometry/index.ts';
import { rect, tileLook } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const COVERING_TYPES_SCENE: Sample = {
  key: 'povrchy-typy',
  title: 'Typy úprav – dlažba pod 45°, obklad na půl s ostěním, kazetový podhled',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Koupelna 3,0 × 2,4 m s oknem a dveřmi. Zkus: klik do koupelny → info box Povrchy → Typy úprav… ' +
    '(nebo pravá lišta → Editor typů → Povrchy): vlevo typy po druzích s počtem místností, uprostřed náhled ' +
    'se spárořezem, vpravo vlastnosti – formát, spára a její barva, zarovnání, vazba (na střih / na půl / ' +
    'na třetinu) a natočení. Dlažba 300×300 je na střih pod 45°, obklad 200×100 „metro“ na půl, strop ' +
    'kazetový podhled 600×600. Změna pole = jeden krok Zpět; smazání používaného typu chce náhradu. ' +
    'Vazba a natočení se hned projeví v půdorysu (styl Projekt), ve 3D (Shift+F4, tlačítko Spáry), ve ' +
    'výkresu obkladu (Obsah → Projekt → Výkresy obkladu) i ve výkazu dlaždic – zkus natočení změnit na 0°. ' +
    'Ostění okna má obklad navázaný na stěnu (ve 3D je vidět, že řady pokračují do ostění a u hrany je celá ' +
    'dlaždice); spáry stěn jsou navázané přes roh (info box → Spárořez → Navázat spáry přes roh) – ve výkresu ' +
    'obkladu potáhni křížek kterékoli stěny a posune se celý pás.',
  build(c) {
    const [top, , , left] = rect(c, 'Obvodová zateplená 465', 3000, 2400);
    c.run('opening.create', { wallId: top, offset: 1000, width: 900, height: 900, sill: 1200 });
    c.run('opening.create', { wallId: left, offset: 800, width: 800, height: 1970, sill: 0 });
    const [bath] = c.run('room.create', { storeyId: c.storeyId, point: vec(1500, 1200), name: 'Koupelna' });
    const [floor] = c.run('coveringType.create', {
      name: 'Dlažba 300×300 pod 45°',
      kind: 'floor-tiles',
      materialId: 'mat-cov-tile-grey',
      appearanceId: tileLook(c, {
        name: 'Dlažba šedá 300 × 300 pod 45°',
        color: '#9b9890',
        format: { width: 300, height: 300, joint: 3 },
        lineColor: '#6f6f6f',
        angle: 45,
      }),
      align: 'axis',
    });
    const [metro] = c.run('coveringType.create', {
      name: 'Obklad metro 200×100',
      kind: 'tiling',
      materialId: 'mat-cov-tile-white',
      appearanceId: tileLook(c, {
        name: 'Obklad metro bílý 200 × 100',
        color: '#e6edf0',
        format: { width: 200, height: 100, joint: 2, bond: 'half' },
        lineColor: '#b8b8b8',
      }),
      align: 'center',
    });
    c.run('covering.setZones', {
      roomId: bath,
      zones: [
        { typeId: metro, top: 2100 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('covering.assign', { roomId: bath, place: 'floor', typeId: floor });
    c.run('covering.assign', { roomId: bath, place: 'ceiling', typeId: 'cov-ceiling-grid-600' });
    c.run('covering.setTileWrap', { roomId: bath, wrap: true });
    c.run('roomElevation.create', { roomId: bath });
  },
};
