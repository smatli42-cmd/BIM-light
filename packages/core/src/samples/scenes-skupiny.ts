// Testovací scéna skupin prvků (pravidla-interakce: Skupiny prvků [R, 2026-11-29]): stávající krov,
// jedna plná vazba (sloupky, pásky, kleštiny) seskupená jako „Plná vazba V1“ a zkopírovaná propojeně.
import type { Sample } from './types.ts';
import { frame, fullTruss, rafters, sectionAt, TRUSS_X } from './krov-frame.ts';
import { groupExtras, pergola } from './skupiny-parts.ts';

export const GROUP_SCENE: Sample = {
  key: 'skupiny',
  title: 'Skupiny prvků – plná vazba krovu jako propojená skupina, otočená stěnová skupina',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Stávající krov; plná vazba (sloupky, pásky, kleštiny) je skupina „Plná vazba V1“, další dvě vazby jsou ' +
    'její propojené kopie po 3 m. Zkus: klik na sloupek vybere celou vazbu (info box Skupina: název, ' +
    'propojená 3 instance) – v půdorysu, v okně Řez A i ve 3D. Tab nad překrývajícími se prvky (vaznice, ' +
    'vazba, pásek) posouvá zvýraznění, stavový řádek ukáže kandidáta, klik ho vybere – tak vybereš jen ' +
    'jeden trám – posuň ho nebo změň v info boxu a ' +
    'změna se projeví ve všech třech vazbách. Info box › Kopírovat: Propojená / Samostatná, posun a počet ' +
    '(6× po 1000). Upravit skupinu: ostatní ztlumené, vyber trám a Přidat / Odebrat vybrané, Hotovo = ' +
    'jeden krok Ctrl+Z. Odpojit udělá z vazby samostatnou (V1-2). Shift / Ctrl+klik přidá prvek, Ctrl+G ' +
    'seskupí s názvem, Ctrl+Shift+G zruší skupinu. Fáze B: vyber vazbu a M (přesun – posune jen ji), K ' +
    '(kopie) nebo P (pole) – v panelu Volby příkazu Propojená / Samostatná (pamatuje si poslední). Vpravo ' +
    'je stěnová skupina „Kout K1“ a její propojená kopie otočená o 90°: prodluž stěnu jedné a druhá se ' +
    'změní otočeně; R (s volbou Otočit kopii) a F (zrcadlit, Shift = na místě) otáčí celou skupinu. Pod ním ' +
    'pergola P1 (deska + trámy) s propojenou kopií otočenou o 30° a samostatnou zrcadlenou – otáčet a ' +
    'zrcadlit jde skupina i výběr ze všech druhů prvků (R, F). Rozbor: Tab vybere jeden prvek, Del ho z ' +
    'instance vyloučí (třetí vazba už má vyloučený pásek – info box › Obnovit vyloučené); dvojklik = Upravit ' +
    'skupinu (nakreslené prvky se přidají samy); info box: typ skupiny, Vybrat všechny instance, počátek ' +
    '(značka v půdorysu), odsazení, Kopie na podlaží (Kout K1 je i na 2.NP); Obsah › Skupiny; Výkaz skupin; ' +
    'Alt+G pozastaví skupiny; Ctrl+C / Ctrl+V skupiny. Přidej &3d (Tab i ve 3D).',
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
    // Fáze B: stěnová skupina „Kout K1“ vedle domu a její propojená kopie otočená o 90° (R s kopií).
    const t = { typeId: c.type('Příčka 125') };
    const a = c.line({ x: 13000, y: 0 }, { x: 16000, y: 0 }, t);
    const b = c.line({ x: 13000, y: 0 }, { x: 13000, y: 2000 }, t);
    const [kout] = c.run('group.create', { memberIds: [a, b], name: 'Kout K1' });
    c.run('group.transform', {
      groupIds: [kout],
      rotate: { center: { x: 17000, y: 4000 }, angleDeg: 90 },
      copy: true,
    });
    pergola(c);
    groupExtras(c);
    sectionAt(c, x0 + 20);
  },
};
