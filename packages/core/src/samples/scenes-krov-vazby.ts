// Testovací scény ke kroku krovu S4c (plné vazby, 2026-11-30): stávající krov uživatelova prvního projektu
// (půdní vestavba se zachovaným krovem – stojatá stolice) vygenerovaný jako stávající, jedna plná vazba
// posunutá na zaměřenou polohu a celý krov zamčený; vedle ležatá stolice z předvolby. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Beam } from '../beam/types.ts';
import { frameOfRoof } from '../roof-frame/generate.ts';
import { frameTrusses, type TrussInfo } from '../roof-frame/truss-list.ts';
import { shell, SPAN } from './krov-frame.ts';
import type { Sample, SampleContext } from './types.ts';

const trusses = (c: SampleContext, roofId: string): TrussInfo[] => {
  const f = frameOfRoof(c.model, roofId);
  return f ? frameTrusses(c.model, f) : [];
};

/** Půdorysná poloha x sloupků vazby (dům je podél osy x). */
function trussX(c: SampleContext, t: TrussInfo | undefined): number {
  const post = t?.beamIds.map((id) => c.model.elements[id] as Beam).find((b) => b.role === 'post');
  return post ? (post.start.x + post.end.x) / 2 : 3000;
}

/** Příčný řez plnou vazbou v místě x (přes celý dům). */
function trussSection(c: SampleContext, x: number, name: string) {
  c.run('section.create', { start: vec(x, -1500), end: vec(x, SPAN + 1500), name });
}

export const KROV_VAZBY: Sample = {
  key: 'krov-vazby',
  title: 'Krov – stávající stojatá stolice podle zaměření (plné vazby, zámek)',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Stávající krov (stav stávající) vygenerovaný předvolbou Stojatá stolice se 2 vaznicemi; první plná vazba ' +
    'posunutá na zaměřenou polohu (2 400 mm od začátku hřebene, o 20 mm níž) a celý krov zamčený. Zkus: ' +
    '1) Klikni na sloupek první vazby → info box Generátor krovu → Plná vazba: poloha od začátku hřebene ' +
    '(změna posune celou vazbu – sloupky, pásky, vzpěry, kleštiny, hambalek) a svislý posun. 2) Vyber střechu ' +
    'a změň sklon – zamčený krov zůstane (nová střecha nad zachovaným krovem); „Vrátit vše generátoru“ ho ' +
    'přepočítá. 3) Obsah → Řezy → Řez V1 – plná vazba. 4) Nastavení krovu… → Vaznice: Stolice stojatá / ležatá.',
  build(c) {
    const { roofId } = shell(c);
    c.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 3500, status: 'existing' });
    const [first] = trusses(c, roofId);
    if (first) c.run('roofFrame.moveTruss', { roofId, truss: first.truss, to: 2400, dz: -20 });
    c.run('roofFrame.lock', { roofId });
    trussSection(c, trussX(c, trusses(c, roofId)[0]), 'Řez V1 – plná vazba');
  },
};

export const KROV_LEZATA: Sample = {
  key: 'krov-lezata',
  title: 'Krov – ležatá stolice (šikmé sloupky, rozpěra, pásky, kleštiny)',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Generátor krovu s předvolbou Ležatá stolice se 2 vaznicemi: v plných vazbách šikmé sloupky z podlahy ' +
    'k vaznicím (sklon 70°), rozpěra mezi hlavami, pásky od sloupku k rozpěře, dolní kleštiny přes celé ' +
    'rozpětí. Zkus: 1) Obsah → Řezy → Řez V1 – ležatá stolice. 2) Nastavení krovu… → Vaznice: sklon šikmých ' +
    'sloupků, výška vaznic, pásky; předvolby stojatá / ležatá. 3) 3D pohled.',
  build(c) {
    const { roofId } = shell(c);
    c.run('roofFrame.create', { roofId, preset: 'lying2', trussSpacing: 3500 });
    trussSection(c, trussX(c, trusses(c, roofId)[0]), 'Řez V1 – ležatá stolice');
  },
};
