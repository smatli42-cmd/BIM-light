// Testovací scéna krovu (S4a): stávající vaznicová soustava s dvojitou stojatou stolicí pod sedlovou
// střechou (vymyšlený dům 10 × 8 m, sklon 45°, nadezdívka 800). Plné vazby (sloupky, pásky do Y, párové
// kleštiny) po 3 m, krokve po 1 m – vše jako stávající (zaměření), kopírováno polem. Jen příkazy z registru.
import type { Sample } from './types.ts';
import { frame, fullTruss, rafters, sectionAt, shell, TRUSS_X, under } from './krov-frame.ts';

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
    const f = frame(c);
    rafters(c, f);
    for (const x of TRUSS_X) fullTruss(c, x, f);
    // Vaznice podle střechy: konce na štítových hranách (nesou přesah štítu).
    c.run('beam.cutToRoof', { beamIds: f.purlins, roofId: f.roofId });
    sectionAt(c, 2520);
  },
};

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
    const f = frame(c);
    for (const x of TRUSS_X) fullTruss(c, x, f);
    sectionAt(c, 5520);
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

/** Spojit prvky a zakončení podle střechy (požadavek uživatele 2026-11-28): volné konce k navázání. */
const KROV_JOIN: Sample = {
  key: 'krov-spojit',
  title: 'Krov – Spojit prvky (E) a Zakončit podle střechy',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Krov s nenavázanými konci: krokve nedosahují k okapu ani hřebeni, sloupky nedosahují k vaznicím, pásek ' +
    'visí, dva trámy vpravo se nepotkávají. Zkus: vyber krokve (rámečkem) → info box Zakončení → „Zakončit ' +
    'podle střechy“ (okap podle úhlu okapu, hřeben); vyber střechu a změň Přesah – konce krokví jdou s ním. ' +
    'Spojit prvky (E, v liště úprav): klik na sloupek a na vaznici = sloupek k líci vaznice; klik na pásek ' +
    'a sloupek, pak pásek a vaznici; dva trámy vpravo = roh s pokosem (v info boxu nástroje i tupý spoj). ' +
    'Vyber víc sloupků, E, klik na vaznici = všechny k ní. Funguje i v okně řezu a ve 3D (&3d). Posuň ' +
    'vaznici – sloupky ji sledují; táhni konec trámu – vazba konce se zruší.',
  build(c) {
    frame(c);
    const beam = (p: Record<string, unknown>) => c.run('beam.create', { storeyId: c.storeyId, ...p });
    for (const x of [1500, 2500, 3500])
      for (const y of [300, 7700])
        beam({
          role: 'rafter',
          start: { x, y, z: under(y) },
          end: { x, y: y < 4000 ? 3700 : 4300, z: under(3700) },
          vAlign: 'bottom',
        });
    for (const y of [2000, 6000])
      beam({ role: 'post', start: { x: 5500, y, z: 200 }, end: { x: 5500, y, z: 2300 } });
    beam({ role: 'brace', start: { x: 5700, y: 2000, z: 1500 }, end: { x: 6300, y: 2000, z: 2300 } });
    beam({ role: 'beam', start: { x: 7000, y: 3000, z: 1000 }, end: { x: 8800, y: 3000, z: 1000 } });
    beam({ role: 'beam', start: { x: 9000, y: 3200, z: 1000 }, end: { x: 9000, y: 5000, z: 1000 } });
    sectionAt(c, 5500);
  },
};

/** Kresba krovu podle ČSN (hlášení uživatele 2026-11-28): půdorys krovu (rovina řezu nad hřebenem). */
const KROV_CSN: Sample = {
  key: 'krov-csn',
  title: 'Krov – kresba podle ČSN (půdorys krovu, příčný a podélný řez dřevem)',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Navázaný stávající krov; půdorys má rovinu řezu nad hřebenem = půdorys krovu (pohled shora): vodorovné ' +
    'prvky (pozednice, vaznice, kleštiny) silnější čarou, krokve a pásky tenčí. Zkus: Podrobnost (spodní ' +
    'lišta) hrubá / střední / jemná; sniž rovinu řezu (Řez 1000): sloupky jsou příčný řez s úhlopříčkami, ' +
    've jemné podrobnosti šrafa dřeva a osy prvků čerchovaně. Obsah → Řezy → Řez A: proříznutá krokev ve své ' +
    'rovině je podélný řez – bez úhlopříček. Paleta: po Střeše klik na Trám ukáže nastavení trámu; ' +
    'Typy trámů… otevře editor typů na Trámech; ve Výběru je v řezu šipka.',
  build(c) {
    KROV.build(c);
    c.run('view.setCutPlane', { viewId: c.viewId, height: 9000 });
  },
};

/** Skrýt v pohledu a Zobrazit skryté prvky (požadavek uživatele 2026-11-28, Revit žárovka): 3D si skrytí pamatuje. */
export const KROV_HIDE_VIEW: Sample = {
  key: 'skryti-pohled',
  title: 'Skrýt ve 3D ikonou, Zobrazit skryté prvky (červeně) a seznam skrytých',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Krov pod střechou (jako scéna Krov S4a), přidej &3d. Zkus: ve 3D klikni na střechu a v liště 3D okna ' +
    'ikonu Skrýt (přeškrtnutá krychle, bez výběru je šedá) – střecha zmizí, krov je vidět. Klikni do půdorysu, ' +
    'pak v Obsahu otevři 3D pohled znovu (nebo zavři a otevři 3D okno): střecha zůstane skrytá – pohled si ' +
    'to pamatuje. Ikona Zobrazit skryté (žárovka): skryté prvky jsou červeně, ostatní bledé; klik na ' +
    'červený prvek ho odkryje, Esc nebo druhý klik na žárovku režim ukončí. Nabídka Skryté: n = seznam ' +
    'skrytých (Odkrýt, Odkrýt vše). Alt+H / Alt+I zůstávají dočasné (tyrkysový rámeček).',
  build(c) {
    KROV.build(c);
  },
};


/** Kreslení krovu v půdorysu (požadavek uživatele 2026-11-28): zdi, strop a střecha – krov se nakreslí. */
const KROV_PLAN: Sample = {
  key: 'krov-pudorys',
  title: 'Krov – kreslení v půdorysu (pozednice na zeď, sloupek k vaznici, pásek, kleština, krokev)',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Dům 10 × 8 m s nadezdívkou 800, stropem a sedlovou střechou 45°, bez krovu. Zkus J (Trám), info box → ' +
    'Prvek krovu a Umístění: Pozednice = klik na zeď (na koruně, k vnitřnímu líci / středu). Vaznice = dva ' +
    'body podél střechy (y ≈ 2000 a 6000), „pod krokvemi“ = výška ze střechy. Sloupek = klik na osu vaznice ' +
    'a klik na vaznici (vršek připojený, spodek na stropu). Pásek = klik na sloupek a na vaznici vlevo či ' +
    'vpravo (45°, rameno 800). Krokev = klik do plochy střechy (od okapu ke hřebeni). Kleština = klik na ' +
    'dvě protilehlé krokve (výška = Výška začátku). Zvedni zeď nebo změň sklon – pozednice a vaznice jdou ' +
    's ní. Řez A ukáže vazbu.',
  build(c) {
    shell(c);
    sectionAt(c, 2520);
  },
};

export const KROV_SCENES: readonly Sample[] = [KROV_PLAN, KROV_CSN, KROV_JOIN, KROV_DRAW, KROV_HIDE, KROV];
