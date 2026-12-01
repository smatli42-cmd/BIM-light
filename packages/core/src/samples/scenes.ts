// Testovací scény k posledním krokům a opravám (pokyn uživatele 2026-11-26): v každé je přesně to, co
// se naposledy dělalo, aby se nemuselo pokaždé kreslit znovu. Nová scéna = nová položka nahoře.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';
import { rect } from './scene-helpers.ts';
import { DIMENSION_SCENES } from './scenes-koty.ts';
import { SLAB_SCENES } from './scenes-desky.ts';
import { ROOM_SCENES } from './scenes-mistnosti.ts';
import { VIEW3D_SCENES } from './scenes-3d.ts';
import { HOUSE } from './house.ts';
import { ELECTRO_SCENES } from './scenes-elektro.ts';
import { ROOF_SCENES, ROOF_TYPE_SCENES } from './scenes-strechy.ts';
import { ELEVATION_SCENES } from './scenes-pohledy.ts';
import { PRIORITY_SCENES } from './scenes-priority.ts';
import { CONFIRMED_SCENES } from './scenes-potvrzeni.ts';
import { KROV_HIDE_VIEW, KROV_SCENES } from './scenes-krov.ts';
import { KROV_GENERATOR, ROOF_WALLPLATE } from './scenes-krov-gen.ts';
import { MOVE_COPY_SCENE } from './scenes-presun.ts';
import { GROUP_SCENE } from './scenes-skupiny.ts';
import { EXTEND_TRIM, TRIM_CORNER } from './scenes-upravy.ts';
import { JOIN_STYLE_SCENE } from './scenes-napojeni.ts';
import { ROOF_STOREY_SCENE } from './scenes-strecha-podlazi.ts';
import { KROV_STOLICE } from './scenes-krov-k3.ts';
import { KROV_STOLICE2 } from './scenes-krov-stolice2.ts';
import { KROV_PASKY } from './scenes-krov-pasky.ts';
import { KROV_PASEK_VYSKA } from './scenes-krov-pasek-vyska.ts';
import { SECTION_SLAB_TYPE_SCENES } from './scenes-rezy-desky.ts';
import { WINDOWS_SCENE } from './scenes-okna.ts';
import { UI_NOTES_SCENE } from './scenes-ui.ts';
import { WINDOWS_ARC_SCENE } from './scenes-okna-oblouk.ts';
import { WINDOWS_OPENING_SCENE } from './scenes-okna-otevirani.ts';
import { WINDOWS_TAGS_SCENE } from './scenes-okna-popisky.ts';
import { OPENING_DIMS_SCENE } from './scenes-koty-oken.ts';
import { DIMENSION_SETTINGS_SCENE } from './scenes-nastaveni-kot.ts';
import { DIMENSION_FONT_SCENE } from './scenes-pismo-kot.ts';
import { KROV_LEZATA, KROV_VAZBY } from './scenes-krov-vazby.ts';
import { KROV_KUSOVNIK } from './scenes-krov-kusovnik.ts';
import { DORMER_SCENE } from './scenes-vikyr.ts';
import { DORMER_TYPE_SCENE } from './scenes-vikyr-typ.ts';
import { KROV_VIEW_HIDDEN } from './scenes-krov-pohled.ts';
import { BEAM_IN_SECTION } from './scenes-tram-v-rezu.ts';
import { TAB_CARD_SCENE } from './scenes-tab-karta.ts';
import { ROOM_LEADER_SCENE } from './scenes-mistnost-odkaz.ts';
import { LEVEL_ARROW_SCENE } from './scenes-vyskova-sipka.ts';
import { STOREYS_SCENE } from './scenes-podlazi.ts';

export const SCENES: readonly Sample[] = [
  STOREYS_SCENE,
  DORMER_TYPE_SCENE,
  LEVEL_ARROW_SCENE,
  ROOM_LEADER_SCENE,
  TAB_CARD_SCENE,
  BEAM_IN_SECTION,
  KROV_VIEW_HIDDEN,
  DORMER_SCENE,
  KROV_KUSOVNIK,
  KROV_VAZBY,
  KROV_LEZATA,
  DIMENSION_FONT_SCENE,
  DIMENSION_SETTINGS_SCENE,
  WINDOWS_TAGS_SCENE,
  OPENING_DIMS_SCENE,
  WINDOWS_OPENING_SCENE,
  WINDOWS_ARC_SCENE,
  KROV_PASEK_VYSKA,
  UI_NOTES_SCENE,
  WINDOWS_SCENE,
  KROV_PASKY,
  KROV_STOLICE2,
  KROV_STOLICE,
  ROOF_STOREY_SCENE,
  JOIN_STYLE_SCENE,
  TRIM_CORNER,
  GROUP_SCENE,
  EXTEND_TRIM,
  MOVE_COPY_SCENE,
  KROV_HIDE_VIEW,
  ROOF_WALLPLATE,
  KROV_GENERATOR,
  ...ROOF_TYPE_SCENES,
  ...KROV_SCENES,
  ...CONFIRMED_SCENES,
  ...PRIORITY_SCENES,
  {
    key: 'popis-skladeb',
    title: 'Popis skladby v řezu',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Ukázkový dům, Řez A (Obsah → Projekt → Řezy → Řez A) má čtyři popisy skladby: obvodová stěna 1.NP (S3), ' +
      'strop nad 1.NP (D1), podlaha (P1, číslované vrstvy) a střecha (R1 – čára kolmo k rovině střechy, ' +
      'vrstvy od krytiny k SDK). Odkazová čára protne konstrukci kolmo, lomí se, ' +
      'popiska má vždy stejný tvar – nahoře číslo konstrukce v kolečku, pod ním vrstvy „Materiál tl. 20 mm“. Zkus: nástroj Popis ' +
      'skladby v paletě (vedle Výškové kóty) → v okně řezu klik do řezané stěny, desky nebo střechy, další kliky = ' +
      'lomy čáry (první vždy kolmo), dvojklik / Enter dokončí, Esc ubere bod. Klik na popis ho vybere, tažení ' +
      'kolečka ho posune, Del smaže. V info boxu: kolečko, název typu, tloušťky, číslování, obrácené pořadí, ' +
      'strana a zarovnání řádků, zámek. Změň skladbu (Editor typů) – popis se hned přepíše.',
    build(c) {
      HOUSE.build(c);
    },
  },
  ...ELEVATION_SCENES,
  ...ROOF_SCENES,
  {
    key: 'rezy-uchopy',
    title: 'Úchopy v řezu – výška stěny, poloha stropu, parapet okna',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Místnost 6 × 4 m s oknem a stropem nad 1.NP, Řez A napříč oknem. Zkus: Obsah → Projekt → Řezy → Řez A, ' +
      'klikni na stěnu s oknem – na horní a spodní hraně se ukážou modré trojúhelníky (úchopy). Táhni horní ' +
      'úchop: vršek se přichytí k úrovni podlaží a hranám stropu, tracker ukazuje výšku; napiš číslo a Enter, ' +
      'Esc zruší, Ctrl+Z vrátí. Vyber okno: spodní úchop mění parapet (nadpraží stojí), horní výšku okna. ' +
      'Vyber strop: tažení ho posune celý (tloušťka je podle typu). Klik na úchop a druhý klik = bez držení.',
    build(c) {
      const t = { typeId: c.type('Zdivo 300') };
      const bottom = c.line(vec(0, 0), vec(6000, 0), t);
      c.line(vec(6000, 0), vec(6000, 4000), t);
      c.line(vec(6000, 4000), vec(0, 4000), t);
      c.line(vec(0, 4000), vec(0, 0), t);
      c.run('opening.create', { wallId: bottom, offset: 2400, width: 1200, height: 1500, sill: 900 });
      const rect = { a: vec(-300, -300), b: vec(6300, 4300) };
      const slab = { storeyId: c.storeyId, typeId: c.slabType('ŽB strop 250'), rect, topOffset: 3000 };
      c.run('slab.create', slab);
      c.run('section.create', { start: vec(3000, -2000), end: vec(3000, 6000) });
    },
  },
  ...ELECTRO_SCENES,
  ...SECTION_SLAB_TYPE_SCENES,
  ...VIEW3D_SCENES,
  ...ROOM_SCENES,
  ...SLAB_SCENES,
  ...DIMENSION_SCENES,
  {
    key: 'z10-vybourani',
    title: 'Z10 – vybouraný úsek a nová stěna',
    kind: 'scena',
    date: '2026-11-26',
    description:
      'Stávající obvodová stěna, prostřední úsek vybouraný (Vybourat úsek) a v mezeře nová stěna. Přepínej ' +
      'filtr rekonstrukce ve spodní liště: Plánovaný stav = stěny napojené bez omítky mezi nimi.',
    build(c) {
      const t = c.type('Obvodová zateplená 465');
      const a = c.line(vec(0, 0), vec(9000, 0), { typeId: t, status: 'existing' });
      c.run('wall.demolishPart', { wallId: a, from: vec(3000, 0), to: vec(6000, 0) });
      c.line(vec(3000, 0), vec(6000, 0), { typeId: t });
      c.run('view.setPhaseFilter', { viewId: c.viewId, filterId: c.phase('Fáze – plánovaný stav') });
    },
  },
  {
    key: 'z10-probourani',
    title: 'Z10 – probourání a zazdívka',
    kind: 'scena',
    date: '2026-11-26',
    description:
      'Stávající místnost: v levé stěně nový otvor (probourání), v horní bouraný otvor (zazdívka). Filtr ' +
      'Srovnávací; zkus i Stávající, Bourací práce (probourání žlutě) a Nový stav (zazdívka červeně).',
    build(c) {
      const [top, , , left] = rect(c, 'Obvodová zateplená 465', 6000, 4000, 'existing');
      c.run('opening.create', {
        wallId: left,
        offset: 1500,
        width: 900,
        height: 2100,
        sill: 0,
        status: 'new',
      });
      c.run('opening.create', {
        wallId: top,
        offset: 2500,
        width: 1200,
        height: 1500,
        sill: 900,
        status: 'demolished',
      });
      c.run('view.setPhaseFilter', { viewId: c.viewId, filterId: c.phase('Fáze – srovnávací') });
    },
  },
  {
    key: 'z10-kontrola',
    title: 'Z10 – kontrola modelu',
    kind: 'scena',
    date: '2026-11-26',
    description:
      'Dvě překrývající se stěny, příčka 6 cm od zdi (nenapojená) a stěna kratší než 10 cm. Nástroj Výběr ' +
      'bez výběru → Kontrola → Zkontrolovat podlaží; klik na varování vybere stěny.',
    build(c) {
      c.line(vec(0, 0), vec(6000, 0), { autoConnect: false });
      c.line(vec(4000, 100), vec(9000, 100), { autoConnect: false, autoCross: false });
      c.line(vec(2000, 3000), vec(2000, 360), { typeId: c.type('Příčka 100'), autoConnect: false });
      c.line(vec(0, 5000), vec(80, 5000), { autoConnect: false });
    },
  },
  {
    key: 'z9-upravy',
    title: 'Z9 – pipeta, výběr stejných, rozdělit s mezerou',
    kind: 'scena',
    date: '2026-11-26',
    description:
      'Místnost se zdivem a třemi příčkami různých typů. Vyber ŽB stěnu → Úpravy → Nasát vlastnosti, vyber ' +
      'příčky → Přenést. Úpravy → Vybrat stejné. Rozdělit s mezerou: Volby příkazu → mezera.',
    build(c) {
      rect(c, 'Zdivo 300', 8000, 5000);
      c.line(vec(2500, 0), vec(2500, 5000), { typeId: c.type('Příčka 125') });
      c.line(vec(5000, 0), vec(5000, 5000), { typeId: c.type('Příčka 100') });
      const rc = c.line(vec(6500, 0), vec(6500, 5000), { typeId: c.type('ŽB stěna 200') });
      c.run('wall.setHeight', {
        wallIds: [rc],
        height: { baseOffset: 0, top: { kind: 'height', value: 2600 } },
      });
    },
  },
  {
    key: 'skladby',
    title: 'Editor typů – společná skladba',
    kind: 'scena',
    date: '2026-11-26',
    description:
      'Typ Nosná zeď 330 sdílí skladbu s typem Zdivo 300. Editor typů → Zdivo 300 → změň tloušťku zdiva: ' +
      'změní se obě stěny. Náhled Půdorys / Řez / 3D, klik na vrstvu.',
    build(c) {
      const shared = c.model.wallTypes[c.type('Zdivo 300')]?.bands[0]?.compositionId ?? '';
      c.run('wallType.setComposition', { typeId: c.type('Nosná zeď 330'), compositionId: shared });
      c.line(vec(0, 0), vec(5000, 0));
      c.line(vec(0, 2000), vec(5000, 2000), { typeId: c.type('Nosná zeď 330') });
    },
  },
  {
    key: 'oblouk-napojeni',
    title: 'Oprava – přímá stěna plynule do oblouku',
    kind: 'scena',
    date: '2026-11-26',
    description:
      'Přímá stěna navazuje pod malým úhlem na oblouk: omítka i izolace se potkají pokosem, bez mezery.',
    build(c) {
      const t = c.type('Obvodová zateplená 465');
      const a = c.line(vec(-5000, 0), vec(0, 0), { typeId: t });
      const path = {
        kind: 'arc',
        start: vec(0, 0),
        end: vec(5000, 1500),
        bulge: Math.tan((-20 * Math.PI) / 180 / 4),
      };
      c.run('wall.create', {
        storeyId: c.storeyId,
        typeId: t,
        path,
        connections: [{ end: 'start', wallId: a, at: 'ATEND' }],
      });
    },
  },
];
