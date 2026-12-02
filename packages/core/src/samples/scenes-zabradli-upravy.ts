// Testovací scéna k připomínkám uživatele k zábradlí (2026-12-02): úchopy konců, vršek sloupku podle madla,
// profily madla a sloupku (dřevěné madlo, plochá ocel), přesah madla zvlášť na začátku a konci, kotvení z boku
// za okrajem ramene. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { stairRoom } from './scenes-schodiste.ts';
import type { Sample } from './types.ts';

export const RAILING_EDIT_SCENE: Sample = {
  key: 'zabradli-upravy',
  title: 'Zábradlí – úchopy konců, profily madla a sloupku, přesah na koncích, kotvení z boku',
  kind: 'scena',
  date: '2026-12-02',
  description:
    'Rovné schodiště se dvěma zábradlími. Vlevo dřevěné kulaté madlo na sloupcích z ploché oceli kotvených ' +
    'z boku (osa za okrajem ramene), přesah madla 300 jen na začátku; vpravo kovová trubka na jeklech shora. ' +
    'Zkus: 1) Vyber zábradlí – na koncích jsou modré úchopy; tažením konec prodloužíš nebo zkrátíš (i ve sklonu ' +
    'ramene). 2) 3D – vršek sloupků je seříznutý podle madla. 3) Info box › Madlo a konce: přesah na začátku ' +
    'a na konci zvlášť (prázdné = z typu), Kontrola ČSN hlásí krátký přesah. 4) Typ › Madlo / Sloupky › Profil – ' +
    'kovová trubka, jekl, plochá ocel, ovál, dřevěné; Kotvení shora / z boku – zábradlí se posune.',
  build(c) {
    stairRoom(c);
    const [, left = '', right = ''] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(900, 1800),
      width: 1200,
      railings: 'both',
    });
    const [wood = ''] = c.run('railingType.create', {
      from: 'ocel-pruty',
      name: 'Dřevěné madlo, plochá ocel',
    });
    c.run('railingType.setProfile', { typeId: wood, part: 'rail', profile: 'wood-round' });
    c.run('railingType.setProfile', { typeId: wood, part: 'post', profile: 'flat' });
    c.run('railingType.update', {
      typeId: wood,
      posts: { mount: 'side' },
      extensionStart: 300,
      extensionEnd: 0,
    });
    c.run('railing.update', { railingId: left, typeId: wood });
    c.run('railing.update', { railingId: right, extendEnd: 300 });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
  },
};
