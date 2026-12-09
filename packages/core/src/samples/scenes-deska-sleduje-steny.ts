// Testovací scéna „deska sleduje stěny“ (návrh `docs/navrh-deska-sleduje-steny.md`, etapa DS1a): místnost ze
// stěn, podlaha obkreslená po lících (mnohoúhelník), strop přes celé stěny a terasa u pravé stěny. Vazby
// hran na stěny založil dotyk; posun nebo změna délky stěny táhne všechny tři desky. Data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const SLAB_FOLLOW_SCENE: Sample = {
  key: 'deska-sleduje-steny',
  title: 'Deska sleduje stěny – podlaha, strop a terasa jdou se stěnou',
  kind: 'scena',
  date: '2026-12-09',
  description:
    'Místnost 6 × 4 m ze stěn: podlaha obkreslená po vnitřních lících (Mnohoúhelník), ŽB strop přes celé ' +
    'stěny (hrany na vnějším líci) a terasa přisazená k pravé stěně. Každá hrana, která se dotýká stěny, je ' +
    'na ni navázaná. Zkus: vyber pravou stěnu a posuň ji (M) nebo táhni – podlaha, strop i terasa jdou s ní; ' +
    'změň délku levé stěny (kóta / úchop) – podlaha a strop se protáhnou. Klik na podlahu: info box ' +
    '„navázáno 4 ze 4 hran“. Posun samotné desky vazby určí znovu dotykem (hrana mimo stěnu se uvolní, ' +
    'upozornění); Zrušit vazbu odpojí hrany – pak deska stojí. Výběr oknem celé místnosti a posun: deska jde ' +
    's ní a vazby drží.',
  build(c) {
    const H = c.model.storeys[c.storeyId]?.height ?? 3000;
    c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(6000, 4000),
    });
    const floor = [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)];
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('Podlaha anhydrit 150'),
      outline: floor,
    });
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(-300, -300), b: vec(6300, 4300) },
      topOffset: H,
    });
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('ŽB základová deska 300'),
      rect: { a: vec(6300, 500), b: vec(8800, 3500) },
    });
  },
};

/** DS1b: stěna, která se dotkne volné hrany desky, ji naváže (nová, posunutá, prodloužená stěna). */
export const SLAB_CONTACT_SCENE: Sample = {
  key: 'deska-dotyk-od-steny',
  title: 'Deska sleduje stěny – stěna, která se desky dotkne, ji naváže',
  kind: 'scena',
  date: '2026-12-09',
  description:
    'Tři stěny místnosti 6 × 4 m (pravá chybí) a podlaha s navázanými hranami jen na stěnách – pravá hrana ' +
    'je volná. Vpravo stojí osamělá stěna. Zkus: vyber ji a posuň (M) o 1 m doleva na pravou hranu desky – ' +
    'program ohlásí „stěna se dotkla desky – navázáno 1 hrana“; potom ji posuň zpět a podlaha se zmenší, jde ' +
    's ní. Nebo nakresli novou stěnu podél pravé hrany. Dotyk jen v rohu nic nenaváže; hrana odpojená ' +
    '(Zrušit vazbu) zůstane odpojená. Rozdělená stěna drží hranu oběma částmi; když se části rozjedou, ' +
    'hrana se v místě styku rozdělí.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(6000, 0), vec(0, 0), vec(0, 4000), vec(6000, 4000)],
    });
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('Podlaha anhydrit 150'),
      outline: [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)],
    });
    c.run('wall.create', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      path: { kind: 'line', start: vec(7000, 0), end: vec(7000, 4000) },
    });
  },
};

/** DS2: rozhraní – podle místnosti pro každou funkci, Shift+klik obvod, řetízek u hran, nabídka hrany. */
export const SLAB_UI_SCENE: Sample = {
  key: 'deska-ovladani-hran',
  title: 'Deska – celý obvod Shift+klikem, řetízek u hran a nabídka hrany',
  kind: 'scena',
  date: '2026-12-09',
  description:
    'Dva prostory se zateplenou obvodovou stěnou a příčkou; vlevo je podlaha, vpravo místnost 101 bez desek. ' +
    'Zkus: (1) klikni do levé podlahy – u hran jsou řetízky; klik na řetízek hranu odpojí (přeškrtnutý), další ' +
    'klik ji obnoví; pravé tlačítko na hraně = nabídka (po vnitřním líci / jádru / ose / vnějším líci, ' +
    'Odsazení…, Navázat na stěnu…). (2) Nástroj Deska (S) › Podle stěn, typ ŽB strop: Shift+klik na stěnu ' +
    'pravého prostoru = strop po celém obvodu; v info boxu zvol, po které čáře stěn má obrys vést. ' +
    '(3) Metoda Podle místnosti: klik do místnosti vytvoří desku s funkcí podle typu (podlaha, strop i nosná ' +
    'deska). Potom posuň příčku – všechny desky jdou s ní; posuň horní obvodovou stěnu – příčka se prodlouží.',
  build(c) {
    c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type('Obvodová zateplená 465'),
      a: vec(0, 0),
      b: vec(8000, 4000),
    });
    c.run('wall.create', {
      storeyId: c.storeyId,
      typeId: c.type('Příčka 150'),
      path: { kind: 'line', start: vec(4500, 0), end: vec(4500, 4000) },
      referenceLine: 'axis',
      autoConnect: true,
    });
    c.run('room.create', { storeyId: c.storeyId, point: vec(6000, 2000) });
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('Podlaha anhydrit 150'),
      outline: [vec(0, 0), vec(4425, 0), vec(4425, 4000), vec(0, 4000)],
    });
  },
};
