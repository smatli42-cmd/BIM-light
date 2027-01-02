// Ukázkový projekt „Rodinný dům – ukázka“ (vymyšlený): co program umí, na jednom místě. 1.NP je
// rekonstrukce stávajícího domu (stávající, bouraná a nová konstrukce, probourání, zazdívka, nika),
// 2.NP nová nástavba; oblouková příčka, otvory, kóty celé stěny a značky typů. Jen příkazy z registru.
import { activeAnnotationLayer } from '../view/effective.ts';
import { wallNear } from '../cabinet/place.ts';
import { houseAtyp } from './scenes-atyp-a2.ts';
import { officeDesk } from './scenes-atyp-a4.ts';
import { houseDormer } from './house-dormer.ts';
import { houseStair, houseStairDrawing } from './house-stair.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { atBack } from './scenes-predmet.ts';
import type { Sample, SampleContext } from './types.ts';
import { tiledFloor } from './scene-helpers.ts';
import { coverings } from './house-coverings.ts';
import { houseCeilings } from './house-ceilings.ts';
import { houseElectro } from './house-electro.ts';
import { houseRoof } from './house-roof.ts';
import { houseWindows } from './house-windows.ts';
import { houseSections } from './house-sections.ts';
import { houseDrafts } from './house-drafts.ts';
import { houseOutlineWall, houseWallShapes } from './house-wall-shape.ts';
import { houseCladding, houseMaterials } from './house-materials.ts';
import { houseFinishes } from './house-finishes.ts';
import { houseCanopy } from './house-canopy.ts';
import { houseShelfTable } from './house-template.ts';
import { houseTables } from './house-tables.ts';
import { savedViewsWithOverrides } from './scenes-pohledy-upravy.ts';

const W = 12000;
const H = 9000;

function opening(
  c: SampleContext,
  wallId: Id,
  offset: number,
  width: number,
  height: number,
  sill: number,
  extra = {},
) {
  return c.run('opening.create', { wallId, offset, width, height, sill, ...extra })[0];
}

/** 1.NP: stávající dům s bouranou příčkou, novými příčkami a probouráním. */
function ground(c: SampleContext) {
  const [top, right, bottom, left] = c.run('wall.rectangle', {
    storeyId: c.storeyId,
    typeId: c.type('Obvodová zateplená 465'),
    a: vec(0, 0),
    b: vec(W, H),
    status: 'existing',
  }) as [Id, Id, Id, Id];
  const existing = { status: 'existing' };
  const bearing = c.line(vec(7000, 0), vec(7000, H), { typeId: c.type('Nosná zeď 330'), ...existing });
  const hall = c.line(vec(0, 5000), vec(7000, 5000), { typeId: c.type('Příčka 125'), ...existing });
  const old = c.line(vec(7000, 4000), vec(W, 4000), { typeId: c.type('Příčka 100'), ...existing });
  c.run('wall.setProperties', { wallIds: [old], status: 'demolished' });
  c.line(vec(7000, 6000), vec(W, 6000), { typeId: c.type('Příčka 100') });
  c.line(vec(3500, 5000), vec(3500, H), { typeId: c.type('SDK příčka 100') });
  const arc = { kind: 'arc', start: vec(1500, 1500), end: vec(4500, 1500), bulge: 0.3 };
  c.run('wall.create', { storeyId: c.storeyId, typeId: c.type('SDK příčka 100'), path: arc });
  const ex = { status: 'existing' };
  opening(c, bottom, 1500, 1500, 1500, 900, ex);
  opening(c, bottom, 8500, 1500, 1500, 900, ex);
  opening(c, top, 2000, 1200, 1500, 900, ex);
  opening(c, right, 1000, 1000, 2100, 0, ex);
  opening(c, left, 2000, 900, 1500, 900, { status: 'demolished' });
  opening(c, hall, 1000, 800, 2000, 0, ex);
  const pass = opening(c, bearing, 2000, 900, 2100, 0, { status: 'new' });
  // Podlaha v novém průchodu celá z jedné strany (ostatní dveře: každá místnost do osy stěny).
  if (pass) c.run('opening.setFloorSplit', { openingIds: [pass], split: 'ref' });
  opening(c, bearing, 6500, 600, 1200, 900, { ...ex, kind: 'niche', depth: 150, side: 'opp' });
  // Okno koupelny s parapetem 1 500 nad rovinou řezu: kreslí se řezem ve středu své výšky (STAV-rovina-rezu).
  c.run('opening.create', { wallId: top, center: vec(9500, H), width: 800, height: 800, sill: 1500, ...ex });
  // Pevná vzdálenost bez pohledu: řezy přibudou později a širší řada by padla na jejich šipky a písmena.
  const plan = c.model.views[c.viewId];
  const annotationLayerId = plan && activeAnnotationLayer(c.model, plan);
  for (const wallId of [bottom, left])
    c.run('dimension.wholeWall', { wallId, distance: 800, walls: true, annotationLayerId });
  c.run('wallTag.tagAll', { viewId: c.viewId });
  slabs(c, c.storeyId, 'ŽB základová deska 300', 465);
  // Typ podlahy s dlažbou (editor typů desek) – připravený v projektu pro koupelnu a kuchyni.
  tiledFloor(c);
  rooms(c, c.storeyId, [
    [800, 3500, 'Obývací pokoj'],
    [1700, 7000, 'Pokoj'],
    [5200, 7000, 'Kuchyně'],
    [9500, 2000, 'Ložnice'],
    [9500, 7500, 'Koupelna'],
  ]);
}

/** Místnosti podlaží (prvky stavby 9): bod uvnitř a název; obrys a plocha se spočítají ze stěn. */
function rooms(c: SampleContext, storeyId: Id, list: readonly (readonly [number, number, string])[]) {
  const cat = (n: string) => Object.values(c.model.roomCategories).find((k) => k.name === n)?.id;
  const category: Record<string, string> = {
    Koupelna: 'Hygienické',
    Kuchyně: 'Kuchyně a stravování',
    Šatna: 'Skladové',
    Komora: 'Skladové',
  };
  for (const [x, y, name] of list) {
    const [id] = c.run('room.create', { storeyId, point: vec(x, y), name });
    c.run('room.update', { roomId: id, categoryId: cat(category[name] ?? 'Obytné') });
    if (!id) continue;
    coverings(c, id, name);
    // Podlaha patří místnosti: obrys od líce k líci, přepočítá se s posunem stěn (vazba desky).
    c.run('slab.create', { storeyId, typeId: c.slabType('Podlaha anhydrit 150'), roomId: id });
  }
}

/**
 * Nosná deska podlaží (D1) pod obvodovými stěnami (`under` = přesah); podlahy jsou po místnostech (`rooms`).
 * Základová deska i strop nad 1.NP patří stávajícímu domu (stav „stávající“; nástavba stojí na stropu).
 * Hrany desky se samy navážou na obvodové stěny dotykem (DS1a) – posun obvodové stěny desku roztáhne.
 */
function slabs(c: SampleContext, storeyId: Id, structure: string, under: number) {
  const r = (d: number) => ({ a: vec(-d, -d), b: vec(W + d, H + d) });
  c.run('slab.create', { storeyId, typeId: c.slabType(structure), rect: r(under), status: 'existing' });
}

/** 2.NP: nová nástavba (obvodové stěny, příčky, okna). */
function upper(c: SampleContext) {
  const [storeyId] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [top, , bottom] = c.run('wall.rectangle', {
    storeyId,
    typeId: c.type('Obvodová zateplená 465'),
    a: vec(0, 0),
    b: vec(W, H),
  }) as [Id, Id, Id, Id];
  const path = (a: readonly [number, number], b: readonly [number, number]) => ({
    kind: 'line',
    start: vec(...a),
    end: vec(...b),
  });
  for (const [a, b, type] of [
    [[7000, 0], [7000, H], 'Nosná zeď 330'],
    [[0, 4500], [7000, 4500], 'Příčka 125'],
    [[7000, 5000], [W, 5000], 'Příčka 100'],
    // Malá komora v rohu šatny (popiska vedle s odkazovou čarou).
    [[8300, 5000], [8300, 6600], 'Příčka 100'],
    [[7000, 6600], [8300, 6600], 'Příčka 100'],
  ] as const)
    c.run('wall.create', { storeyId, typeId: c.type(type), path: path(a, b), autoConnect: true });
  opening(c, bottom, 2000, 1500, 1500, 900);
  opening(c, bottom, 8500, 1500, 1500, 900);
  opening(c, top, 3000, 2400, 2200, 0);
  if (!storeyId) return;
  slabs(c, storeyId, 'ŽB strop 250', 315);
  rooms(c, storeyId, [
    [3500, 2000, 'Pokoj'],
    [3500, 7000, 'Pracovna'],
    [9500, 2500, 'Ložnice'],
    [9500, 7000, 'Šatna'],
    [7650, 5800, 'Komora'],
  ]);
  storeRoomLeader(c, storeyId);
  // Schodiště z 1.NP (S2): otvor ve stropě nad 1.NP vyřízne samo, kóta k nosné zdi.
  houseStair(c, c.storeyId, storeyId);
}

/** Komora je malá: razítko vedle v šatně, lomená odkazová čára (pokyn uživatele 2026-11-30). */
function storeRoomLeader(c: SampleContext, storeyId: Id) {
  const id = Object.values(c.model.rooms).find((r) => r.storeyId === storeyId && r.name === 'Komora')?.id;
  if (!id) return;
  c.run('room.update', { roomId: id, stampAt: vec(10100, 5620) });
  c.run('room.addTagLeaderElbow', { roomId: id, segment: 0, point: vec(8700, 5620) });
}

/** D4: nové příčky 1.NP mají vršek ke stropu nad 1.NP (spodní líc stropu 2.NP). */
function attachPartitions(c: SampleContext) {
  const ids = Object.values(c.model.elements)
    .filter((e) => e.category === 'wall' && e.storeyId === c.storeyId && e.status === 'new')
    .map((e) => e.id);
  c.run('wall.attachTop', { wallIds: ids });
}

export const HOUSE: Sample = {
  key: 'dum',
  title: 'Rodinný dům – ukázka',
  kind: 'projekt',
  date: '2026-11-26',
  description:
    'Vymyšlený rodinný dům: 1.NP rekonstrukce (stávající, bouraná a nová konstrukce, probourání, zazdívka, ' +
    'nika, oblouková příčka), 2.NP nástavba s valbovou střechou. Desky: základová deska, strop nad 1.NP s otvorem pro schodiště (vyřízlo ho schodiště U z 1.NP) a podlahy vázané na místnosti; ' +
    'nové příčky 1.NP mají vršek ke stropu, kóta od otvoru ve stropě k nosné zdi, výkaz desek. Kóty, ' +
    'značky typů, výkazy; místnosti s plochou podle ČSN 73 4301, Výpis místností, povrchy (obklad, ' +
    'dlažba, sokl, malba) a Výkaz povrchů; řezy A, B a 4 pohledy (Obsah → Projekt); schodiště okótované, s řezem C – schodiště, detaily nástupu a výstupu a výpisy schodišť a dílů; filtr rekonstrukce ' +
    've spodní liště; elektro v 1.NP (přepínač Elektro nahoře); okna a dveře O1–O3, D1–D3 (francouzské okno ve 2.NP); ' +
    'styl „Projekt – kóty v m“ s vlastním nastavením kót (tečky, metry, písmo Arial Narrow); krov s výkresy ' +
    'Půdorys krovu a Příčná vazba a Kusovníkem krovu; pultový vikýř s oknem v ploše střechy (výměny v krovu); ' +
    'prázdné 1.PP pod přízemím (Nastavení ▸ Nastavení podlaží…); 2D kresba: terasa (šrafa s ostrůvkem), osa vstupu; lichoběžníková zídka u terasy (400 → 250), záhon jako stěna z obrysu; ' +
    'materiály XPS a OSB načtené z knihovny a Malba šalvějová (Editor typů › Materiály); plochá stříška nad vstupem ' +
    's vpustí a spádem (plocha-strecha); koupelna s vanou, umyvadlem, WC a podhledem.',
  build(c) {
    ground(c);
    upper(c);
    houseRoof(c, W, H);
    houseWindows(c);
    houseDormer(c);
    attachPartitions(c);
    houseSections(c, W, H);
    houseStairDrawing(c);
    houseElectro(c);
    houseDimensionStyle(c);
    houseRoofDrawings(c);
    houseDrafts(c, W);
    houseWallShapes(c);
    houseOutlineWall(c);
    houseMaterials(c);
    houseFinishes(c);
    houseDisplayItems(c);
    // 1.PP pod přízemím (správa podlaží 2026-12-01): vložení pod 1.NP na ±0,000 roste dolů, nic se nehne.
    c.run('storey.insert', { storeyId: c.storeyId, where: 'below', height: 2600 });
    // Uložené pohledy ve složkách (SP2) až na konci, aby se id ostatních prvků neposunula.
    savedViewsWithOverrides(c);
    // Informace o projektu (výkresy V1): vymyšlená kancelář a projektant; název domu zůstává.
    c.run('project.setInfo', {
      values: { officeName: 'Ateliér Vzor', chiefDesigner: 'Ing. arch. Jan Vzorný', stage: 'studie' },
    });
    // Vestavěná skříň v ložnici u obvodové zdi (nábytek N1), na konci receptu – id ostatních se neposunou.
    c.run('cabinet.create', {
      storeyId: c.storeyId,
      point: vec(10935, 3200),
      angle: -90,
      width: 1000,
      height: 2200,
      depth: 600,
      plinth: 80,
      shelves: 4,
      doors: 2,
      mark: 'A1',
      name: 'Šatní skříň',
    });
    houseCladding(c);
    // Plochá stříška nad vstupem s vpustí (plocha-strecha P1), na konci receptu – id ostatních se neposunou.
    houseCanopy(c);
    // Volný nábytek (předměty P1): postel čelem ke stěně ložnice, jídelní stůl se 4 židlemi v kuchyni.
    c.run('item.place', { template: 'bed', storeyId: c.storeyId, point: vec(9000, 3925) });
    c.run('item.place', { template: 'table', storeyId: c.storeyId, point: vec(5250, 7450) });
    houseKitchen(c);
    // Řez šatní skříní pro truhláře (účel Nábytek, pokyn uživatele 2026-12-13): značka jen v sadě Nábytek.
    c.run('section.create', {
      start: vec(9800, 3200),
      end: vec(11600, 3200),
      direction: 'left',
      purpose: 'furniture',
      name: 'Řez skříní A1',
    });
    houseAtypAll(c);
    houseMicrowave(c);
    houseShelfTable(c);
    houseBath(c);
    houseCeilings(c);
    houseTables(c);
  },
};

/** Zařizovací předměty koupelny (navrh-3d-tvary T5): vana, umyvadlo a WC – na konci receptu. */
function houseBath(c: SampleContext) {
  const at = (x: number, y: number, rotation = 0) => ({ storeyId: c.storeyId, point: vec(x, y), rotation });
  const ids = [
    ...c.run('item.place', { template: 'bathtub', ...at(11050, 9000) }),
    ...c.run('item.place', { template: 'washbasin', ...at(8000, 9000) }),
    ...c.run('item.place', { template: 'wc', ...at(10800, 6100, 180) }),
  ];
  // Uchycené na stěnu (navrh-zarizovaci-predmety Z1): jdou s ní a míra na osu jde přepsat.
  for (const itemId of ids) c.run('item.attachToWall', { itemId });
}

/** Jednotný předmět J1: mikrovlnka na pracovní desce kuchyně (uložení na ploše) – na konci receptu. */
function houseMicrowave(c: SampleContext) {
  const desk = Object.values(c.model.worktops)[0];
  const worktop = desk?.id;
  const k3 = c.model.cabinets[desk?.cabinetIds[2] ?? ''];
  if (!k3 || !worktop) return;
  const mount = { kind: 'face', host: { worktop } };
  c.run('item.place', { template: 'microwave', storeyId: k3.storeyId, ...atBack(c, k3.id), mount });
}

/** Atyp A1–A2 ve skříni A1 a pracovní stůl na míru A4 – na konci receptu, ať id ostatních stojí. */
function houseAtypAll(c: SampleContext) {
  houseAtyp(c);
  officeDesk(c, vec(1200, 1200), 'S1');
}

/** Kuchyňská linka (E4e): tři spodní skříňky u horní obvodové zdi kuchyně a pracovní deska přes ně. */
function houseKitchen(c: SampleContext) {
  const wall = wallNear(c.model, c.storeyId, vec(4700, 8600), 2000);
  if (!wall) return;
  const cabinetIds = [4100, 4700, 5300].flatMap((x) =>
    c.run('cabinet.create', {
      wallId: wall.id,
      point: vec(x, 8600),
      ...{ width: 600, height: 870, depth: 560, plinth: 100, plinthStyle: 'legs', doors: 1 },
      mark: 'K1',
      name: 'Kuchyňská spodní',
    }),
  );
  c.run('worktop.create', { cabinetIds });
}

/** Nastavení zobrazení (NZ1): ve Studii jsou čáry nad rovinou řezu tenčí – význam čáry upravený ve stylu. */
function houseDisplayItems(c: SampleContext) {
  const study = Object.values(c.model.display.styles).find((s) => s.name === 'Studie');
  if (study) c.run('display.setLineMeanings', { styleId: study.id, meanings: { above: { pen: 3 } } });
}

/** Výkresy krovu (S4d): Půdorys krovu se značkami pozic, Příčná vazba s kótami; výpis = Kusovník krovu. */
function houseRoofDrawings(c: SampleContext) {
  const roofId = Object.values(c.model.roofFrames)[0]?.roofId;
  if (roofId) c.run('roofFrame.drawings', { roofId });
}

/** Styl s vlastním nastavením kót (Nastavení kót, 2026-11-30): kóty v metrech, tečky, písmo – na výběr v pohledu. */
function houseDimensionStyle(c: SampleContext) {
  const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
  if (!project) return;
  c.run('style.create', {
    name: 'Projekt – kóty v m',
    fromStyleId: project.id,
    items: {
      'dimension.marker': { options: { shape: 'dot' } },
      'dimension.text': { options: { unit: 'm', decimals: 2, trailingZeros: true, font: 'Arial Narrow' } },
    },
  });
}
