// Testovací scéna krovu (S4a): stávající vaznicová soustava s dvojitou stojatou stolicí pod sedlovou
// střechou (vymyšlený dům 10 × 8 m, sklon 45°, nadezdívka 800). Plné vazby (sloupky, pásky do Y, párové
// kleštiny) po 3 m, krokve po 1 m – vše jako stávající (zaměření), kopírováno polem. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const SPAN = 8000;
const LENGTH = 10000;
const KNEE = 800;
const PURLIN_Y = [2000, 6000];
/** Spodní líc krokví (ref. rovina) nad podlažím v místě y: sklon 45°, ref. čára na vnějším líci zdi. */
const under = (y: number) => KNEE + Math.min(y, SPAN - y);

function building(c: SampleContext): void {
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } };
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(LENGTH, 0), vec(LENGTH, SPAN), vec(0, SPAN)],
    closed: true,
    height,
    status: 'existing',
  });
  const rect = { a: vec(0, 0), b: vec(LENGTH, SPAN) };
  const [roofId] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect,
    shape: 'gable',
    slope: 45,
    refOffset: KNEE,
  });
  c.run('wall.attachRoof', { wallIds, roofId });
}

/** Jedna plná vazba v rovině x: sloupky pod vaznicemi, pásky do Y k vaznicím, párové kleštiny. */
function fullTruss(c: SampleContext, x: number, purlins: readonly string[]): string[] {
  const beam = (p: Record<string, unknown>) =>
    c.run('beam.create', { storeyId: c.storeyId, status: 'existing', ...p });
  const out: string[] = [];
  PURLIN_Y.forEach((y, i) => {
    const top = under(y) - 200;
    // Sloupek oříznutý k vaznici (zakončení k prvku).
    const endCut = { kind: 'element', elementId: purlins[i] };
    out.push(...beam({ role: 'post', start: { x, y, z: 0 }, end: { x, y, z: top - 50 }, endCut }));
    for (const dx of [-900, 900])
      out.push(...beam({ role: 'brace', start: { x, y, z: top - 900 }, end: { x: x + dx, y, z: top - 60 } }));
  });
  const z = under(PURLIN_Y[0] as number) - 450;
  const y0 = z - KNEE - 150;
  for (const dx of [-100, 100])
    out.push(
      ...beam({ role: 'collar', start: { x: x + dx, y: y0, z }, end: { x: x + dx, y: SPAN - y0, z } }),
    );
  return out;
}

function rafters(c: SampleContext): void {
  const pair = (x: number) =>
    [-500, SPAN + 500].flatMap((y) =>
      c.run('beam.create', {
        storeyId: c.storeyId,
        role: 'rafter',
        status: 'existing',
        start: { x, y, z: under(y < 0 ? 0 : SPAN) - 500 },
        end: { x, y: SPAN / 2, z: under(SPAN / 2) },
        vAlign: 'bottom',
        // Okap a hřeben svislým (olovnicovým) řezem.
        startCut: { kind: 'vertical' },
        endCut: { kind: 'vertical' },
      }),
    );
  c.run('selection.copyArray', { beamIds: pair(500), vector: { x: 1000, y: 0 }, count: 9 });
}

const KROV: Sample = {
  key: 'krov',
  title: 'Krov S4a – stávající krov se stojatou stolicí (trámy, řez vazbou, kopie s polem)',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Stávající krov pod sedlovou střechou 45° (dům 10 × 8 m, nadezdívka 800): pozednice, dvě středové ' +
    'vaznice na sloupcích s pásky do Y, párové kleštiny v plných vazbách po 3 m, krokve po 1 m. Vše má stav ' +
    'Stávající. Zkus: Obsah → Projekt → Řezy → Řez A (příčný řez plnou vazbou): průřezy se šrafou dřeva ' +
    've skutečných výškách. Nástroj Trám (J): v okně řezu klik – klik nakreslí trám přímo ve výšce (bod ' +
    'řezu = 3D bod), přichytí se k rohům trámů; v půdorysu se kreslí ve výškách z info boxu. Vyber trám – ' +
    'info box: role, typ (průřez), body osy, natočení, zarovnání, stav; čtverečky na koncích táhni (i v ' +
    'řezu). Vazbu vyber rámečkem zprava přes vazbu a v info boxu Kopírovat v rozteči (nebo P – Pole). ' +
    'Editor typů → Trámy; Výkazy → Výkaz trámů; přidej &3d.',
  build(c) {
    frame(c, 2500);
    rafters(c);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', { start: vec(2520, -2000), end: vec(2520, SPAN + 2000), styleId });
  },
};

/** Dům, pozednice, vaznice a plné vazby od x (po 3 m) – bez krokví. */
function frame(c: SampleContext, firstTruss: number) {
  building(c);
  const beam = (p: Record<string, unknown>) =>
    c.run('beam.create', { storeyId: c.storeyId, status: 'existing', ...p });
  for (const y of [150, SPAN - 150])
    beam({
      role: 'wallplate',
      start: { x: 0, y, z: KNEE },
      end: { x: LENGTH, y, z: KNEE },
      vAlign: 'bottom',
    });
  const purlins = PURLIN_Y.flatMap((y) =>
    beam({
      role: 'purlin',
      start: { x: 0, y, z: under(y) },
      end: { x: LENGTH, y, z: under(y) },
      vAlign: 'top',
    }),
  );
  const truss = fullTruss(c, firstTruss, purlins);
  c.run('selection.copyArray', { beamIds: truss, vector: { x: 3000, y: 0 }, count: 2 });
}

/** Kreslení krokve v řezu (hlášení uživatele 2026-11-28): krov bez krokví, Řez A plnou vazbou. */
const KROV_DRAW: Sample = {
  key: 'krov-rez',
  title: 'Krov – kreslení krokve v řezu (přichytávání, kreslená čára, zakončení)',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Stávající stojatá stolice bez krokví, Řez A plnou vazbou. Zkus: Obsah → Projekt → Řezy → Řez A, J (Trám), role Krokev – ' +
    'v okně řezu je kurzor kříž; najeď na spodní hranu nosné vrstvy střechy (popis „hrana – Krokve s ' +
    'tepelnou izolací“), klik u okapu a klik u hřebene: krokev leží spodním lícem na kreslené čáře. ' +
    'Mezerník přepne kreslenou čáru (spodní líc / osa / horní líc), tracker ukazuje délku, úhel a čáru; čísla ' +
    '= délka, Tab = úhel, Shift = vodorovně / svisle, Alt vypne přichytávání. Vyber krokev → info box ' +
    'Zakončení: začátek a konec svisle / vodorovně / pod úhlem / k prvku (sloupky jsou oříznuté k vaznici); ' +
    'změna zarovnání nechá krokev na místě. Přidej &3d.',
  build(c) {
    frame(c, 2500);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', { start: vec(5520, -2000), end: vec(5520, SPAN + 2000), styleId });
  },
};

/** Skrývání ve 3D (úkol 2026-11-28): krov bez střechy ve 3D, střecha jde zase zapnout v panelu Vrstvy. */
const KROV_HIDE: Sample = {
  key: 'krov-skryti',
  title: 'Skrývání ve 3D – krov bez střechy, izolace vazby, Zobrazit vše',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Stávající krov (jako scéna Krov S4a), ve 3D pohledu je vypnutá vrstva Střechy. Zkus: přidej &3d, klikni do ' +
    '3D okna – panel Vrstvy má v nadpisu „3D“ a oko u Střechy ji zase ukáže (půdorys se nemění). Vyber krokev ' +
    've 3D a Alt+H (nebo info box › Zobrazení v okně › Skrýt): zmizí, okno má tyrkysový rámeček. Vyber v ' +
    'půdorysu rámečkem jednu plnou vazbu a Alt+I (Izolovat): ve 3D okně nebo v půdorysu zůstane jen ona. ' +
    'Alt+R nebo „Zobrazit vše“ v rámečku vrátí vše. F4 = jen výběr ve 3D, Shift+F4 = vše. Stěny pod skrytou ' +
    'střechou zůstanou dořezané (skrytí je jen zobrazení). Pravé tlačítko v půdorysu má stejné položky.',
  build(c) {
    KROV.build(c);
    const viewId = Object.keys(c.model.views3d)[0] ?? '';
    const layerId = Object.values(c.model.display.layers).find((l) => l.name === 'Střechy')?.id ?? '';
    c.run('view3d.setLayerState', { viewId, layerId, visible: false });
  },
};

export const KROV_SCENES: readonly Sample[] = [KROV_DRAW, KROV_HIDE, KROV];
