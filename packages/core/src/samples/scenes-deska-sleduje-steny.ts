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
