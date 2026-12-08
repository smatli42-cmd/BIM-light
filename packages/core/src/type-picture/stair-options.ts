// Obrázky voleb typu schodiště (požadavek uživatele 2026-12-09; Archicad – náhled u každé volby, Revit – náhled
// typu): ke každé volbě výřez vzoru (řez u nástupu / výstupu pro zakončení, řez stupni pro tloušťky, příčný
// řez pro schodnice, půdorys pro zobrazení), co se zvýrazní a jedna věta do bubliny. Klíč = cesta pole typu
// (treads.nosing, plan.show) nebo pole dílu skladby podle druhu (body.thickness, stringer.foot.shape).
// Nová volba bez obrázku neprojde testem (pictures.test.ts – projde pole typu a popis polí dílů).
import { PART_KIND_FIELDS } from '../commands/stair/assembly-fields.ts';
import type { StairPartKind } from '../stair/parts/types.ts';
import type { PictureRegion } from './regions.ts';
import type { PictureHighlight } from './render.ts';

export interface OptionPicture {
  readonly region: PictureRegion;
  /** Jedna věta: co volba dělá. */
  readonly hint: string;
  /** Co zvýraznit; 'part' = upravovaný díl skladby. */
  readonly highlight: PictureHighlight | 'part' | null;
  /** Vzor s vřetenovým schodištěm (díl Prut). */
  readonly spiral?: boolean;
}

const stair = (...match: string[]): PictureHighlight => ({ kind: 'stair', match });
const o = (
  region: PictureRegion,
  hint: string,
  highlight: OptionPicture['highlight'] = null,
): OptionPicture => ({
  region,
  hint,
  highlight,
});

/** Volby typu mimo skladbu (konstrukce, nášlapy, schodnice, podesta, půdorys, stupně). */
export const STAIR_TYPE_PICTURES: Readonly<Record<string, OptionPicture>> = {
  structure: o(
    'cross',
    'Nosná konstrukce: deska, schodnice pod stupni, konzoly ze stěny nebo boční schodnice.',
    stair('all'),
  ),
  rulesId: o('steps', 'Sada pravidel, podle které kontrola hlídá výšku h a šířku b stupně (2h + b, sklon).'),
  riserMax: o(
    'steps',
    'Největší výška stupně h – počet stupňů je nejmenší, při kterém h tuto mez nepřekročí.',
    stair('tread'),
  ),
  treadMin: o('steps', 'Nejmenší šířka stupně b – kratší stupně program nenavrhne.', stair('tread')),
  slabThickness: o('flight', 'Tloušťka desky ramene a podesty kolmo ke sklonu.', stair('all')),
  materialId: o(
    'flight',
    'Materiál nosné konstrukce – šrafa a barva v řezu, materiál ve 3D a ve výkazu.',
    stair('all'),
  ),
  landing: o(
    'landing',
    'Podesta jako deska, nebo rám s pochozí vrstvou z materiálu nášlapů.',
    stair('landing'),
  ),
  'treads.open': o(
    'steps',
    'Otevřené stupně: bez podstupnic, mezi nášlapy je vidět skrz.',
    stair('tread', 'riser'),
  ),
  'treads.thickness': o('steps', 'Tloušťka nášlapu (stupnice) na nosné konstrukci.', stair('tread')),
  'treads.nosing': o(
    'steps',
    'O kolik nášlap přesahuje přes nižší stupeň (přední hrana vpřed).',
    stair('tread'),
  ),
  'treads.materialId': o('steps', 'Materiál nášlapů – prázdné = jako nosná konstrukce.', stair('tread')),
  'stringers.layout': o('cross', 'Jedna schodnice v ose ramene, nebo dvě pod okraji.', stair('stringer')),
  'stringers.shape': o(
    'flight',
    'Horní hrana schodnice: zubová (pod každým stupněm), nebo rovná se sklonem.',
    stair('stringer'),
  ),
  'stringers.width': o(
    'cross',
    'Tloušťka schodnice – plech nebo profil (napříč ramenem).',
    stair('stringer'),
  ),
  'stringers.depth': o('flight', 'Výška schodnice kolmo ke sklonu pod hranou stupně.', stair('stringer')),
  'stringers.inset': o('cross', 'Odsazení schodnice od okraje ramene.', stair('stringer')),
  'stringers.materialId': o(
    'flight',
    'Materiál schodnic – prázdné = jako nosná konstrukce.',
    stair('stringer'),
  ),
  'plan.show': o(
    'plan',
    'Co z ramen kreslit v půdorysu: obě části se zlomem, jen pod nebo nad rovinou řezu, nebo celé.',
  ),
  'plan.cutAbove': o('plan', 'Výška roviny řezu schodištěm nad nástupem; prázdné = jako pohled.'),
  'plan.cutLine': o(
    'plan',
    'Čára zlomu v rovině řezu: se zalomením podle ČSN, dvojitá, jednoduchá, nebo žádná.',
  ),
  'plan.cutAngle': o('plan', 'Úhel šikmé čáry zlomu k ose ramene.'),
  'plan.walkline': o('plan', 'Výstupní čára s kroužkem na nástupu a šipkou na výstupu.'),
  assembly: o(
    'whole',
    'Skladba = díly schodiště (těleso, schodnice, stupnice, podstupnice); každý díl se upravuje sám.',
    stair('all'),
  ),
};

const end = (where: 'foot' | 'head', what: string): OptionPicture =>
  o(where, `${where === 'foot' ? 'Dole u nástupu' : 'Nahoře u výstupu'}: ${what}`, 'part');

const ENDS = (where: 'foot' | 'head'): Record<string, OptionPicture> => ({
  [`${where}.shape`]: end(where, 'uložení na nosnou desku, do líce (svislý řez), nebo ozub.'),
  [`${where}.depth`]: end(where, 'o kolik je nosná úroveň pod hotovou podlahou (skladba podlahy).'),
  [`${where}.auto`]: end(
    where,
    'nosnou úroveň vzít ze skladby podlahy v modelu (desky u nástupu a výstupu).',
  ),
  [`${where}.length`]: end(where, 'délka dosedací plochy nebo ozubu.'),
});

/** Díl Prut (vřeteno) má smysl jen na vřetenovém schodišti – obrázek kreslí vzor s vřetenem. */
const onSpiral = (x: Record<string, OptionPicture>): Record<string, OptionPicture> =>
  Object.fromEntries(Object.entries(x).map(([k, v]) => [k, { ...v, spiral: true }]));

const COMMON = (region: PictureRegion, what: string): Record<string, OptionPicture> => ({
  materialId: o(region, `Materiál dílu ${what} – prázdné = materiál typu.`, 'part'),
  landings: o('landing', `Díl ${what} pokračuje i na podestách.`, 'part'),
});

/** Pole dílů skladby podle druhu (klíč pole jako v PART_KIND_FIELDS, zakončení foot.* / head.*). */
export const STAIR_PART_PICTURES: Readonly<Record<StairPartKind, Readonly<Record<string, OptionPicture>>>> = {
  body: {
    ...COMMON('flight', 'těleso'),
    thickness: o('flight', 'Tloušťka desky pod stupni kolmo ke sklonu.', 'part'),
    bottom: o(
      'flight',
      'Spodek tělesa: rovný se sklonem, zubatý (lomenice), nebo vodorovný (plné stupně).',
      'part',
    ),
    ...ENDS('foot'),
    ...ENDS('head'),
  },
  stringer: {
    ...COMMON('flight', 'schodnice'),
    position: o('cross', 'Boční schodnice (stupně mezi nimi), nebo pásy pod stupni.', 'part'),
    sides: o('cross', 'Boční schodnice: na obou stranách, jen vlevo, nebo jen vpravo.', 'part'),
    count: o('cross', 'Počet pásů pod stupni – rozmístí se rovnoměrně.', 'part'),
    offset: o('cross', 'Odsazení vnějšího líce krajního pásu od okraje ramene.', 'part'),
    width: o('cross', 'Tloušťka pásu nebo plechu (napříč ramenem).', 'part'),
    depth: o('flight', 'Výška pásu kolmo ke sklonu.', 'part'),
    above: o('flight', 'Boční schodnice: o kolik je horní hrana nad čárou předních hran stupňů.', 'part'),
    shape: o('flight', 'Horní hrana pásu: rovná se sklonem, nebo zubová pod každým stupněm.', 'part'),
    ...ENDS('foot'),
    ...ENDS('head'),
  },
  tread: {
    ...COMMON('steps', 'stupnice'),
    thickness: o('steps', 'Tloušťka stupnice (nášlapu).', 'part'),
    nosing: o('steps', 'Přesah stupnice přes nižší stupeň (přední hrana vpřed).', 'part'),
    sideOffset: o('cross', 'Odsazení stupnice od okraje ramene; záporné = přesah do stran.', 'part'),
  },
  riser: {
    ...COMMON('steps', 'podstupnice'),
    thickness: o('steps', 'Tloušťka podstupnice (čela stupně).', 'part'),
  },
  member: onSpiral({
    ...COMMON('spindle', 'vřeteno'),
    at: o('spindle', 'Kde prut stojí – ve středu oblouku ramene (vřeteno).', 'part'),
    diameter: o('plan', 'Průměr trubky vřetena.', 'part'),
    extend: o('spindle', 'O kolik vřeteno přesahuje nad poslední stupeň.', 'part'),
    'foot.shape': o('spindle', 'Dole: uložení vřetena na nosnou desku, do líce, nebo ozub.', 'part'),
    'foot.depth': o('spindle', 'Dole: o kolik je nosná úroveň pod hotovou podlahou.', 'part'),
    'foot.auto': o('spindle', 'Dole: nosnou úroveň vzít ze skladby podlahy v modelu.', 'part'),
    'foot.length': o('spindle', 'Dole: délka dosedací plochy.', 'part'),
  }),
};

/** Pole dílu, která mají obrázek (bez názvu a seznamu ramen – ty se v Editoru typů nenastavují). */
export function partPictureKeys(kind: StairPartKind, endFields: readonly string[]): string[] {
  return PART_KIND_FIELDS[kind]
    .filter((k) => k !== 'name' && k !== 'flights')
    .flatMap((k) => (k === 'foot' || k === 'head' ? endFields.map((f) => `${k}.${f}`) : [k]));
}
