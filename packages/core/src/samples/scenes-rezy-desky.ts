// Testovací scény řezů a typů desek (vyčleněno ze scenes.ts – velikost souborů, základ 33; čisté přesunutí).
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';
import { rect, tiledFloor } from './scene-helpers.ts';
import { HOUSE } from './house.ts';

export const SECTION_SLAB_TYPE_SCENES: readonly Sample[] = [
  {
    key: 'rezy',
    title: 'Řezy a pohledy z modelu, nástroj Řez',
    kind: 'scena',
    date: '2026-11-27',
    description:
      'Ukázkový dům s řezy A, B a čtyřmi pohledy. V půdorysu je značka řezu (tlusté konce, šipky, písmeno). ' +
      'Zkus: Obsah → Projekt → Řezy → Řez A: stěny a desky proříznuté po vrstvách se šrafami, za rovinou ' +
      'tenké pohledové hrany, úrovně podlaží s výškovými kótami. Kolečko přibližuje, tažení posouvá. ' +
      'Pohledy → 1 Jižní (fasáda). Řez C je zalomený se stylem „6 m, vzdálená oblast od 3 m“ (vzdálené ' +
      'prvky tence šedě). Nástroj Řez v paletě: klik začátek, konec, klik na stranu pohledu; v info boxu ' +
      'styl, vrstva, rovný / zalomený, hloubka, vzdálená oblast. Výběr: klik na čáru řezu, úchyty na koncích, ' +
      'tažení čáry posune, dvojklik otevře řez, Del smaže. V Řezu A jsou výškové kóty podle ČSN 01 3420; ' +
      'nástroj Výšková kóta v paletě: v okně řezu klik na hranu nebo úroveň, druhý klik umístí praporek. ' +
      'V půdorysu 1.NP: výšková kóta podlahy v rámečku a kóta terénu RT / UT u nároží (týž nástroj v půdorysu).',
    build(c) {
      HOUSE.build(c);
    },
  },
  {
    key: 'typy-desek',
    title: 'Editor typů – typy desek (nosné desky a podlahy)',
    kind: 'scena',
    date: '2026-11-27',
    description:
      'Místnost 6 × 4 m se stropem „ŽB strop 200“ a podlahou „Podlaha dlažba 160“ – oba typy vznikly ' +
      'duplikováním v editoru typů (vlastní skladba). Zkus: levý panel → Editor typů → záložka Desky; ' +
      'seznam je rozdělený na Nosné desky a Podlahy. Vyber typ, změň tloušťku vrstvy, přidej vrstvu navrch, ' +
      'přesuň ji šipkou, klikni na vrstvu v náhledu řezu. Duplikovat, přejmenovat, Smazat (jen nepoužitý). ' +
      'Nebo vyber desku → info box Konstrukce → Upravit v editoru typů.',
    build(c) {
      rect(c, 'Zdivo 300', 6000, 4000);
      const [rc] = c.run('slabType.duplicate', {
        typeId: c.slabType('ŽB strop 250'),
        name: 'ŽB strop 200',
        ownComposition: true,
      });
      c.run('slabType.update', { typeId: rc, mark: 'D3' });
      c.run('slabType.updateLayer', { typeId: rc, layerIndex: 1, thickness: 200 });
      const floor = tiledFloor(c);
      const sid = c.storeyId;
      c.run('slab.create', { storeyId: sid, typeId: rc, rect: { a: vec(-300, -300), b: vec(6300, 4300) } });
      c.run('slab.create', { storeyId: sid, typeId: floor, rect: { a: vec(0, 0), b: vec(6000, 4000) } });
    },
  },
];
