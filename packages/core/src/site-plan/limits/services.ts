// Veřejné služby ochran a omezení (navrh-situace kap. 5, ověřeno 25. 12. 2026). Adresy jsou pevné v kódu, odejde jen
// zjednodušený obrys místa.
import type { JtskPoint } from '../../terrain/types.ts';

const NPU = 'https://geoportal.npu.cz/arcgis/rest/services';
const MONUMENTS = `${NPU}/Tematicke/CP_UAP/MapServer`;
const FINDS = `${NPU}/ISAD/Uzemi_archeologickeho_nalezu_public/MapServer`;
const WATER = 'https://ags.vuv.cz/arcgis/rest/services/isvs_voda/isvs_voda/MapServer';
const NATURE = 'https://gis.nature.cz/arcgis/rest/services/UzemniOchrana';
const GEOLOGY = 'https://mapy.geology.cz/arcgis/rest/services';
const RUIAN =
  'https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer';

/** Jeden dotaz: vrstva, pole odpovědi a okolí místa v metrech. */
export interface Ask {
  readonly layer: string;
  readonly fields: string;
  readonly around?: number;
}
const ask = (layer: string, fields: string, around?: number): Ask => ({ layer, fields, ...(around && { around }) }); // prettier-ignore

const MONUMENT = 'PrStav_id,PrStavNazev';
const SLIDE = 'nazev,aktivita';

export const ASKS = {
  reserve: ask(`${MONUMENTS}/18`, 'PrStavNazev'),
  zone: ask(`${MONUMENTS}/19`, 'PrStavNazev'),
  landscapeZone: ask(`${MONUMENTS}/20`, 'PrStavNazev'),
  protection: ask(`${MONUMENTS}/21`, 'PrStavNazev'),
  nationalNear: ask(`${MONUMENTS}/13`, MONUMENT, 150),
  monumentNear: ask(`${MONUMENTS}/14`, MONUMENT, 150),
  nationalHere: ask(`${MONUMENTS}/13`, MONUMENT),
  monumentHere: ask(`${MONUMENTS}/14`, MONUMENT),
  finds1: ask(`${FINDS}/5`, 'Nazev'),
  finds2: ask(`${FINDS}/6`, 'Nazev'),
  finds2band: ask(`${FINDS}/7`, 'Kategorie'),
  finds4: ask(`${FINDS}/8`, 'Kategorie'),
  radon: ask(`${GEOLOGY}/Geohazardy/radon50/MapServer/1`, 'radon_idx'),
  boreholes: ask(`${GEOLOGY}/Prozkoumanost/Vrtna_prozkoumanost/MapServer/1`, 'hloubka,x,y', 300),
  slidePoint: ask(`${GEOLOGY}/Geohazardy/svahove_deformace/MapServer/0`, SLIDE),
  slideArea: ask(`${GEOLOGY}/Geohazardy/svahove_deformace/MapServer/1`, SLIDE),
  slideLine: ask(`${GEOLOGY}/Geohazardy/svahove_deformace/MapServer/2`, SLIDE),
  mined: ask(`${GEOLOGY}/Dulni_Dila/poddolovana_uzemi/MapServer/1`, 'nazev'),
  tree: ask(`${RUIAN}/63`, 'nazev', 200),
  treeBand: ask(`${RUIAN}/65`, 'nazev'),
  soil: ask(`${RUIAN}/28`, 'nazev'),
  flood100: ask(`${WATER}/13`, 'NAZ_TOK'),
  flood20: ask(`${WATER}/14`, 'NAZ_TOK'),
  flood5: ask(`${WATER}/15`, 'NAZ_TOK'),
  floodActive: ask(`${WATER}/11`, 'NAZ_TOK'),
  waterReservoir: ask(`${WATER}/2`, 'NAZEV,STUPEN'),
  waterSource: ask(`${WATER}/3`, 'NAZEV_AKCE,STUPEN'),
  waterArea: ask(`${WATER}/0`, 'NAZ_CHO'),
  natureSmall: ask(`${NATURE}/ChranUzemi/MapServer/0`, 'KAT,NAZEV'),
  natureBand: ask(`${NATURE}/ChranUzemi/MapServer/1`, 'KAT,NAZEV'),
  natureLarge: ask(`${NATURE}/ChranUzemi/MapServer/3`, 'KAT,NAZEV'),
  natureContract: ask(`${NATURE}/ChranUzemi/MapServer/4`, 'KAT,NAZEV'),
  birds: ask(`${NATURE}/Natura2000/MapServer/0`, 'NAZEV'),
  habitats: ask(`${NATURE}/Natura2000/MapServer/1`, 'NAZEV'),
} as const satisfies Readonly<Record<string, Ask>>;
export type AskKey = keyof typeof ASKS;

/** Vrstvy, na které smí platforma sáhnout. */
export const LIMIT_SERVICES: readonly string[] = [
  ...new Set(Object.values(ASKS).map((a) => `${a.layer}/query`)),
];

/** Národní geoportál územního plánování: otevře ho uživatel, program z něj nestahuje. */
export const PLAN_URL = 'https://uzemniplanovani.gov.cz/';

/** Dotaz na prvky vrstvy, které zasahují do obrysu (nebo do jeho okolí). */
export function askUrl(key: AskKey, rings: readonly (readonly JtskPoint[])[]): string {
  const { layer, fields, around }: Ask = ASKS[key];
  const params: Record<string, string> = {
    geometry: JSON.stringify({ rings }),
    geometryType: 'esriGeometryPolygon',
    inSR: '5514',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: fields,
    returnGeometry: 'false',
    ...(around && { distance: String(around), units: 'esriSRUnit_Meter' }),
    f: 'json',
  };
  const text = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  return `${layer}/query?${text.join('&')}`;
}
