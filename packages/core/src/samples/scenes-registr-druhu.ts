// Testovací scéna ke kolu 5 oprav z revize (registr druhů prvků, 2026-12-03): podlaží, na kterém je od
// každého běžného druhu něco – stěny s oknem, schodiště se zábradlím, volné zábradlí, svítidlo, 2D kresba,
// kóta, výšková kóta, stříška a terasa vedle domu – a jeho kopie (Duplikovat). Jen příkazy z registru,
// data vymyšlená.
import { vec } from '../geometry/index.ts';
import { electroView, onCeiling } from './electro-sample.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const KIND_REGISTRY_SCENE: Sample = {
  key: 'registr-druhu',
  title:
    'Registr druhů prvků – kopie podlaží, výběr, skrytí, vrstvy a info box pro všechny druhy (opravy z revize, kolo 5)',
  kind: 'scena',
  date: '2026-12-03',
  description:
    'Místnost se schodištěm a zábradlím, volným zábradlím, svítidlem, čarou 2D kresby, kótou a výškovou kótou, ' +
    'vedle stříška; ' +
    'pohled je ve stylu Elektro (stavba šedě), aby bylo vidět i svítidlo. Zkus: 1) Přepni na 2.NP – je to ' +
    'kopie 1.NP (Duplikovat) a má i schodiště, obě zábradlí, svítidlo, 2D kresbu a výškovou kótu (dřív ' +
    'schodiště a zábradlí chyběly). Zkus sám: Obsah → podlaží → Duplikovat. 2) Vyber stěnu a Alt+I (izolovat): ' +
    'zmizí i schodiště, zábradlí a svítidlo, kóty a 2D kresba zůstanou; Alt+R vrátí vše. 3) Najeď myší na ' +
    'schodiště nebo zábradlí – karta prvku ukáže druh, podlaží a typ. 4) Konzole: ' +
    "__bim.query('element.find', { categories: ['stair', 'railing', 'electro', 'draft'] }) najde prvky všech " +
    "druhů; jejich id jde dát do __bim.run('view.hideElements', { viewId, elementIds }) a do " +
    "__bim.run('selection.delete', { stairIds, railingIds, electroIds }). 5) Výběr (kolo 5b): rámeček " +
    'z prázdného místa přes celý výkres vybere i schodiště, obě zábradlí, 2D čáru a stříšku vedle domu; klikni ' +
    'na schodiště a Shift + rámečkem přidej volné zábradlí – schodiště zůstane vybrané; Ctrl+A vybere vše, ' +
    'Delete smaže a jedno Ctrl+Z vrátí. Kóty jsou ve stylu Elektro skryté – přepni styl pohledu na Studie ' +
    "a rámeček vezme i kótu a výškovou kótu. Totéž pro AI: __bim.query('selection.box', { viewId }). " +
    '6) Skrýt a izolovat (kolo 5c): klikni na schodiště – je modře obtažené – a Alt+H ho skryje, Alt+R ' +
    'vrátí; Alt+I ukáže jen schodiště; totéž zábradlí a 2D čára. V info boxu jsou tlačítka Skrýt, Izolovat ' +
    'a Skrýt v pohledu. 7) Vrstvy označených: vyber rámečkem terasu (deska vpravo dole) a ve spodní liště ' +
    'ikona Rychlé volby vrstev › Skrýt vrstvy označených – desky zmizí (dřív „Nejdřív vyber prvky“); Ctrl+Z vrátí. 8) Info box: ' +
    'klik na schodiště ukáže jeho panel; Shift + rámečkem přidej stěnu a terasu – nadpis je „Výběr“ a panely ' +
    'jsou pod sebou. 9) Skupina: vyber stěny, Ctrl+G, pak Upravit skupinu, nakresli schodiště (nástroj ' +
    'Schodiště) a dej Hotovo – schodiště je členem skupiny (klik na stěnu ho vybere s ní).',
  build(c) {
    const [south] = rect(c, 'Zdivo 300', 9000, 6000);
    c.run('opening.create', { wallId: south, offset: 5500, width: 1500, height: 1250, sill: 900 });
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(1200, 1200),
      width: 1000,
      railings: 'right',
    });
    c.run('railing.create', {
      storeyId: c.storeyId,
      segments: [{ kind: 'free', points: [vec(5000, 4500), vec(8000, 4500)] }],
    });
    onCeiling(c, 'lamp', vec(6500, 2500));
    c.run('draft.create', {
      storeyId: c.storeyId,
      shape: { kind: 'line', a: vec(5000, 5200), b: vec(8000, 5200) },
    });
    c.run('planLevelDim.create', { storeyId: c.storeyId, point: vec(6500, 3500) });
    // Stříška vedle domu (kolo 5b): střecha, kterou jde vybrat rámečkem.
    c.run('roof.create', {
      storeyId: c.storeyId,
      typeId: Object.values(c.model.roofTypes)[0]?.id,
      rect: { a: vec(10500, 1000), b: vec(13500, 4000) },
      shape: 'gable',
      slope: 25,
      overhang: 0,
      refOffset: 2400,
    });
    // Terasa vedle domu (kolo 5c): deska pro „Skrýt vrstvy označených“ a výběr více druhů najednou.
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: Object.values(c.model.slabTypes)[0]?.id,
      rect: { a: vec(10500, 4800), b: vec(13500, 6800) },
    });
    c.run('dimension.create', { kind: 'length', ref: { wallId: south, face: 'ref' }, viewId: c.viewId });
    electroView(c);
    c.run('storey.duplicate', { storeyId: c.storeyId, name: '2.NP' });
  },
};
