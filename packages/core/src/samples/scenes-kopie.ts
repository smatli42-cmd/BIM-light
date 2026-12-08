// Testovací scéna – kopie prvků mezi projekty (docs/STAV-kopie-mezi-projekty.md, 2026-12-08): zkušební
// projekt se schodištěm se skladbou a zábradlím a místností se stěnami, okny a povrchy. Typ „Zdivo 300“ má
// změněnou značku, aby vložení do nového projektu ukázalo kopii „Zdivo 300 (2)“. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

function coveringType(c: SampleContext, name: string): Id | undefined {
  return Object.values(c.model.coveringTypes).find((t) => t.name === name)?.id;
}

export const COPY_BETWEEN_PROJECTS_SCENE: Sample = {
  key: 'kopie-mezi-projekty',
  title: 'Kopie mezi projekty – schodiště a místnost do jiného projektu',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Zkušební projekt: vlevo místnost 6 × 4 m se dvěma okny, dlažbou a obkladem jedné stěny, vpravo rovné ' +
    'schodiště se skladbou „deska s obkladem“ a zábradlím. Zkus: 1) Otevři druhou kartu prohlížeče se stejnou ' +
    'adresou bez ?ukazka a založ nový projekt (Soubor › Nový). 2) Tady vyber schodiště, Ctrl+C; ve druhé kartě ' +
    'Ctrl+V a klikni – schodiště přijde i se zábradlím, typem, skladbou a materiály. 3) Totéž s místností ' +
    'a jejími stěnami (výběr oknem) – okna, dlažba i obklad jdou s nimi; „Zdivo 300“ tu má značku Z9, takže ' +
    've druhém projektu vznikne „Zdivo 300 (2)“ (hláška po vložení). 4) Samotné okno se nevloží – hláška řekne, ' +
    'ať přibereš stěnu. 5) Soubor › Uložit výběr do souboru… a ve druhé kartě Vložit ze souboru… dělá totéž přes ' +
    'soubor .bimmod. Každé vložení je jeden krok Zpět.',
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [top, , bottom] = rect(c, 'Zdivo 300', 6000, 4000);
    c.run('wallType.setMark', { typeId: c.type('Zdivo 300'), mark: 'Z9' });
    if (bottom) c.run('window.place', { wallId: bottom, template: 'okno-2k', offset: 2000 });
    if (top) c.run('window.place', { wallId: top, template: 'okno-1k', offset: 1000 });
    const [roomId] = c.run('room.create', { storeyId: c.storeyId, point: vec(3000, 2000), name: 'Koupelna' });
    const floor = coveringType(c, 'Dlažba 600×600 šedá');
    const tile = coveringType(c, 'Obklad 300×600 bílý');
    if (roomId && floor) c.run('covering.assign', { roomId, place: 'floor', typeId: floor });
    if (roomId && tile && top)
      c.run('covering.assign', { roomId, place: 'walls', typeId: tile, wallId: top, side: 'ref' });
    const [stairId] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(9000, 0),
      width: 1000,
      railings: 'left',
    });
    if (stairId) c.run('stair.setAssembly', { stairId, from: 'zb-deska-obklad' });
  },
};
