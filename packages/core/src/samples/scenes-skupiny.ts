// Testovací scéna skupin prvků (pravidla-interakce: Skupiny prvků [R, 2026-11-29]): stávající krov,
// jedna plná vazba (sloupky, pásky, kleštiny) seskupená jako „Plná vazba V1“ a zkopírovaná propojeně.
import type { Sample } from './types.ts';
import { frame, fullTruss, rafters, sectionAt, TRUSS_X } from './krov-frame.ts';

export const GROUP_SCENE: Sample = {
  key: 'skupiny',
  title: 'Skupiny prvků – plná vazba krovu jako propojená skupina',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Stávající krov; plná vazba (sloupky, pásky, kleštiny) je skupina „Plná vazba V1“, další dvě vazby jsou ' +
    'její propojené kopie po 3 m. Zkus: klik na sloupek vybere celou vazbu (info box Skupina: název, ' +
    'propojená 3 instance); Tab nebo dvojklik vybere jen jeden trám – posuň ho nebo změň v info boxu a ' +
    'změna se projeví ve všech třech vazbách. Info box › Kopírovat: Propojená / Samostatná, posun a počet ' +
    '(6× po 1000). Upravit skupinu: ostatní ztlumené, vyber trám a Přidat / Odebrat vybrané, Hotovo = ' +
    'jeden krok Ctrl+Z. Odpojit udělá z vazby samostatnou (V1-2). Shift / Ctrl+klik přidá prvek, Ctrl+G ' +
    'seskupí s názvem, Ctrl+Shift+G zruší skupinu. Přidej &3d.',
  build(c) {
    const f = frame(c);
    rafters(c, f);
    const x0 = TRUSS_X[0] ?? 2500;
    const before = new Set(Object.keys(c.model.elements));
    fullTruss(c, x0, f);
    const memberIds = Object.keys(c.model.elements).filter((id) => !before.has(id));
    const [groupId] = c.run('group.create', { memberIds, name: 'Plná vazba V1' });
    const step = (TRUSS_X[1] ?? 5500) - x0;
    c.run('group.copy', { groupId, vector: { x: step, y: 0 }, count: TRUSS_X.length - 1 });
    sectionAt(c, x0 + 20);
  },
};
