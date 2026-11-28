// Testovací scény střech (rozhodnutí 11, krok S1): valbová, sedlová se štíty a L s úžlabím a různými
// sklony; řez napříč valbovou střechou. Jen příkazy z registru (stejná cesta jako AI).
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const roofType = (c: SampleContext, name: string) =>
  Object.values(c.model.roofTypes).find((t) => t.name === name)?.id ?? '';

/** Obvodové stěny; `top` = výška stěn (nadezdívka pod střechou podkroví), jinak výška podlaží. */
function walls(c: SampleContext, pts: readonly [number, number][], top?: number): string[] {
  const points = pts.map(([x, y]) => vec(x, y));
  const height = top && { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: top } };
  const typeId = c.type('Zdivo 300');
  return c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId,
    points,
    closed: true,
    ...(height && { height }),
  });
}

const L: [number, number][] = [
  [28000, 0],
  [40000, 0],
  [40000, 6000],
  [34000, 6000],
  [34000, 12000],
  [28000, 12000],
];

/** Hlášení uživatele 2026-11-28: typy střech v editoru typů a výběr střechy v řezu. */
export const ROOF_TYPE_SCENES: readonly Sample[] = [
  {
    key: 'strechy-typy-rez',
    title: 'Střechy – typy v editoru typů, výběr střechy v řezu',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Dům 10 × 7 m s nadezdívkou 1000, sedlová střecha typu R4 (kopie R1 s krokvemi 240) a zaměřená ' +
      'vaznice. Zkus: vyber střechu → Skladba → Upravit v editoru typů… – záložka Střechy: seznam typů, ' +
      'náhled řezu skladbou (ref. rovina na spodním líci krokví), změň tloušťku krokví, ↑ ↓, + vrstva, ' +
      'Duplikovat, Smazat (jen nepoužitý typ). Obsah → Projekt → Řezy → Řez A: klik na proříznutou ' +
      'střechu ji vybere (vaznice v rovině řezu má přednost, Tab přepne na střechu), rámeček, Del; úchop ' +
      'u okapu = výška ref. čáry. Řez B před domem: klik na rovinu střechy za řezem ji vybere.',
    build(c) {
      const r1 = roofType(c, 'Šikmá střecha, pálená krytina');
      const [typeId] = c.run('roofType.duplicate', {
        typeId: r1,
        name: 'Šikmá střecha, krokve 240',
        ownComposition: true,
      });
      c.run('roofType.update', { typeId, mark: 'R4' });
      c.run('roofType.updateLayer', { typeId, layerIndex: 2, thickness: 240 });
      const ids = walls(
        c,
        [
          [0, 0],
          [10000, 0],
          [10000, 7000],
          [0, 7000],
        ],
        1000,
      );
      const rect = { a: vec(-300, -300), b: vec(10300, 7300) };
      const base = { storeyId: c.storeyId, typeId, shape: 'gable', slope: 40, refOffset: 1000 };
      c.run('roof.create', { ...base, rect });
      c.run('wall.attachRoof', { wallIds: ids });
      const z = 1000 + 1300 * Math.tan((40 * Math.PI) / 180) + 120;
      c.run('beam.create', {
        storeyId: c.storeyId,
        status: 'existing',
        role: 'purlin',
        start: { x: 0, y: 1000, z },
        end: { x: 10000, y: 1000, z },
      });
      const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
      c.run('section.create', { start: vec(5000, -2000), end: vec(5000, 9000), styleId });
      c.run('section.create', { start: vec(-1000, -2500), end: vec(11000, -2500), styleId });
    },
  },
];

export const ROOF_SCENES: readonly Sample[] = [
  {
    key: 'strechy-s3',
    title: 'Střechy S3 – stěny pod střechou (štít, nadezdívka) a podkroví podle ČSN 73 4301',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Vlevo podkroví: nadezdívka 600 mm, sedlová střecha 40° s ref. čárou 600 nad podlahou, všechny stěny ' +
      'i příčka mají vršek ke střeše – štítové zdi mají tvar štítu, nadezdívka sahá šikmo pod krokve. Dvě ' +
      'místnosti: plocha jen se světlou výškou ≥ 1,30 m (čárkovaná čára „h = 1,30“), v info boxu místnosti ' +
      'Půdorys celkem, Pod 1,30 m a podíl plochy ≥ 2,30 m. Vpravo přízemní dům se sedlovou střechou, štítové ' +
      'zdi připojené. Zkus: vyber stěnu → Výška a úroveň → Odpojit od střechy / Připojit vršek ke střeše; ' +
      'vyber střechu → Stěny pod střechou; změň sklon nebo Ref. čáru – stěny i plochy se přepočítají. ' +
      'Obsah → Projekt → Řezy → Řez A: štít v řezu; přidej &3d. Výkazy: Výpis místností (pod 1,30 m).',
    build(c) {
      const typeId = roofType(c, 'Šikmá střecha, pálená krytina');
      const attic = walls(
        c,
        [
          [0, 0],
          [10000, 0],
          [10000, 7000],
          [0, 7000],
        ],
        600,
      );
      const inner = c.line(vec(6000, 300), vec(6000, 6700), { typeId: c.type('Příčka 125') });
      const base = { storeyId: c.storeyId, typeId, shape: 'gable', slope: 40 };
      const [a] = c.run('roof.create', {
        ...base,
        rect: { a: vec(0, 0), b: vec(10000, 7000) },
        refOffset: 600,
      });
      c.run('wall.attachRoof', { wallIds: [...attic, inner], roofId: a });
      c.run('room.create', { storeyId: c.storeyId, point: vec(3000, 3500), name: 'Pokoj' });
      c.run('room.create', { storeyId: c.storeyId, point: vec(8000, 3500), name: 'Koupelna' });
      const house = walls(c, [
        [14000, 0],
        [24000, 0],
        [24000, 6000],
        [14000, 6000],
      ]);
      const rect = { a: vec(14000, 0), b: vec(24000, 6000) };
      c.run('roof.create', { ...base, rect, refOffset: 3000 });
      c.run('wall.attachRoof', { wallIds: [house[1], house[3]] });
      const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
      // Řez napříč podkrovím: nadezdívky a střecha v řezu, štítová zeď za ním v pohledu.
      c.run('section.create', { start: vec(3000, -2000), end: vec(3000, 9000), styleId });
    },
  },
  {
    key: 'strechy-polovalba',
    title: 'Střechy – polovalba, střecha podle obrysu budovy, tažení hrany',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Vlevo dům s polovalbovou střechou vytvořenou podle obrysu budovy (ref. čára po vnějším líci nosné ' +
      'vrstvy stěn, výška z vršku stěn), vpravo dům tvaru L bez střechy. Zkus: H (Střecha) → Konstrukční ' +
      'metoda „Podle obrysu budovy“ (poslední ikona), Tvar polovalbová nebo valbová, najeď do L – ukáže ' +
      'se náhled – a klikni. Vyber střechu vlevo: kolečka uprostřed hran ref. čáry táhni (hrana se posune ' +
      'rovnoběžně, sousední se prodlouží; číslo v trackeru + Enter, Esc zruší, jedno Ctrl+Z). Klikni na ' +
      'štítek „2 · polovalba 40°“ – v info boxu Hrana 2: výška zlomu, sklon valby, přesah; druh přepni na ' +
      'štít nebo sklon. Přidej &3d: štít do výšky zlomu, nad ním malá valba.',
    build(c) {
      walls(c, [
        [0, 0],
        [10000, 0],
        [10000, 7000],
        [0, 7000],
      ]);
      walls(c, [
        [14000, 0],
        [24000, 0],
        [24000, 5000],
        [19000, 5000],
        [19000, 10000],
        [14000, 10000],
      ]);
      const typeId = roofType(c, 'Šikmá střecha, pálená krytina');
      const fromWalls = { point: vec(5000, 3500) };
      c.run('roof.create', { storeyId: c.storeyId, typeId, fromWalls, shape: 'halfhip', slope: 40 });
    },
  },
  {
    key: 'strechy-nastroj',
    title: 'Střechy S2 – nástroj Střecha (ikona domu, klávesa H)',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Dva domy bez střechy (obdélník a L) a vpravo hotová valbová střecha k úpravám. Zkus: v paletě ikona ' +
      'Střecha (domek) nebo klávesa H. V info boxu Konstrukční metoda (mnohoúhelník / obdélník / natočený ' +
      'obdélník), Tvar (pultová / sedlová / valbová), Sklon, Ref. čára nad podlahou podlaží, Přesah, Úhel ' +
      'okapu; Ref. čára (abs.), Okap (abs.) a Tloušťka kolmo se dopočítají. Obdélníkem klikni dva rohy ' +
      'obvodové zdi (přichytává se k lícům, čísla v trackeru, Tab, Enter) – už při kreslení se ukazuje ' +
      'spočítaná střecha. U L použij mnohoúhelník (klik na první bod nebo dvojklik uzavře). Hotovou střechu ' +
      'vyber, klikni na štítek hrany „2 · 35°“ nebo na okap – v info boxu Hrana 2: druh sklon / štít, sklon, ' +
      'přesah. Modré čtverečky v rozích ref. čáry jdou táhnout; tažení hřebene posune celou střechu, Del, Ctrl+Z.',
    build(c) {
      walls(c, [
        [0, 0],
        [10000, 0],
        [10000, 7000],
        [0, 7000],
      ]);
      walls(c, [
        [14000, 0],
        [24000, 0],
        [24000, 5000],
        [19000, 5000],
        [19000, 10000],
        [14000, 10000],
      ]);
      walls(c, [
        [28000, 0],
        [36000, 0],
        [36000, 6000],
        [28000, 6000],
      ]);
      const rect = { a: vec(28000, 0), b: vec(36000, 6000) };
      const typeId = roofType(c, 'Šikmá střecha, pálená krytina');
      c.run('roof.create', { storeyId: c.storeyId, typeId, rect, shape: 'hip', slope: 35, refOffset: 3000 });
    },
  },
  {
    key: 'strechy',
    title: 'Střechy S1 – valbová, sedlová se štíty, L s úžlabím',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Tři střechy nad obdélníky stěn: vlevo valbová 35° (přesah 500), uprostřed sedlová 40° se štíty, ' +
      'vpravo L s úžlabím a různými sklony (45° / 30°) s ref. čárou jen 400 nad podlahou (podkroví, nadezdívka 400). ' +
      'Hřebeny, nároží a úžlabí se spočítají. V půdorysu: střecha nad rovinou řezu čárkovaně, u L pod ' +
      'rovinou řezu plně a průsečík s rovinou řezu perem řezu. Zkus: klik na hranu střechy (okap, hřeben) ' +
      'ji vybere – info box: Typ, Sklon, Ref. čára nad podlahou, Ref. čára (abs.), Přesah, Úhel okapu, Okap ' +
      '(abs.), Skladba, hrany (sklon / štít a sklon každé hrany). Přepni hranu na štít – roviny se přepočítají. ' +
      'Tažení posune, Del smaže, Ctrl+Z vrátí. Obsah → Projekt → Řezy → Řez A: vrstvy střechy se šrafami. ' +
      'Přidej &3d do adresy: tělesa vrstev v barvách materiálů, klik vybere střechu.',
    build(c) {
      const r1 = roofType(c, 'Šikmá střecha, pálená krytina');
      const r2 = roofType(c, 'Šikmá střecha, plechová krytina');
      walls(c, [
        [0, 0],
        [10000, 0],
        [10000, 6000],
        [0, 6000],
      ]);
      walls(c, [
        [14000, 0],
        [24000, 0],
        [24000, 6000],
        [14000, 6000],
      ]);
      walls(c, L, 400);
      const base = { storeyId: c.storeyId, refOffset: 3000 };
      const hip = { a: vec(0, 0), b: vec(10000, 6000) };
      c.run('roof.create', { ...base, typeId: r1, rect: hip, shape: 'hip', slope: 35 });
      const gable = { a: vec(14000, 0), b: vec(24000, 6000) };
      c.run('roof.create', { ...base, typeId: r2, rect: gable, shape: 'gable', slope: 40 });
      const outline = L.map(([x, y]) => vec(x, y));
      const [l] = c.run('roof.create', { ...base, typeId: r1, outline, slope: 45, refOffset: 400 });
      c.run('roof.setEdge', { roofId: l, indices: [1, 2], slope: 30 });
      const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
      c.run('section.create', { start: vec(5000, -3000), end: vec(5000, 9000), styleId });
    },
  },
];
