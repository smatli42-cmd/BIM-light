// Služby ČÚZK pro terén (navrh-teren 2.4 a 3.1). Adresy jsou pevné v kódu: uživatel ani AI je nezadává a jinam se
// nic neposílá. Odejde jen hledaný text a výřez mapy.
import { LIMIT_SERVICES } from '../../site-plan/limits/services.ts';
import type { JtskBox, JtskPoint, NetworkLayer } from '../types.ts';

const HOST = 'https://ags.cuzk.gov.cz';
const RUIAN = `${HOST}/arcgis/rest/services/RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer`;
const GEOCODE = `${RUIAN}/exts/GeocodeSOE/findAddressCandidates`;
const PARCELS = `${RUIAN}/5/query`;
/** Definiční body parcel = místa čísel v katastrální mapě. */
const PARCEL_POINTS = `${RUIAN}/0/query`;
const HEIGHTS = `${HOST}/arcgis2/rest/services/dmr5g/ImageServer/exportImage`;
const PHOTO = `${HOST}/arcgis1/rest/services/ORTOFOTO/MapServer/export`;
/** Základní topografická mapa. */
const TOPO = `${HOST}/arcgis1/rest/services/ZTM/MapServer/export`;
const ADDRESSES = `${RUIAN}/1/query`;
const BUILDINGS = `${RUIAN}/3/query`;
const STREETS = `${RUIAN}/4/query`;
/** Katastrální území s údajem, jestli mají digitální mapu. */
const AREAS = `${RUIAN}/7/query`;
/** Obrázek katastrální mapy (WMS): i tam, kde mapa není digitální. */
const CADASTRE_IMAGE = 'https://services.cuzk.gov.cz/wms/wms.asp';
/** Digitální technická mapa krajů (WMS): inženýrské sítě a polohopis. */
const NETWORKS = 'https://dmvs.cuzk.gov.cz/api/wms/dtm_ti_ver';
const SURVEY = 'https://dmvs.cuzk.gov.cz/api/wms/dtm_zps_linie_body';
/** Digitální katastrální mapa jednoho území (ZIP se souborem DXF). */
const cadastreDxf = (code: number) => `https://services.cuzk.gov.cz/dxf/ku/${code}.zip`;

/** Jediné adresy, na které smí platforma sáhnout. */
export const ALLOWED_SERVICES: readonly string[] = [
  GEOCODE, PARCELS, PARCEL_POINTS, HEIGHTS, PHOTO, TOPO, ADDRESSES, BUILDINGS, STREETS, AREAS, CADASTRE_IMAGE,
  NETWORKS, SURVEY, ...LIMIT_SERVICES,
]; // prettier-ignore
/** Soubor katastrálního území: liší se jen šestimístný kód. */
const ALLOWED_FILE = /^https:\/\/services\.cuzk\.gov\.cz\/dxf\/ku\/\d{6}\.zip$/;

/** Je adresa jedna z povolených služeb? (celá cesta, jen parametry za otazníkem nebo kód území se liší) */
export const isAllowedUrl = (url: string) =>
  ALLOWED_SERVICES.some((a) => url.startsWith(`${a}?`)) || ALLOWED_FILE.test(url);

const query = (base: string, params: Readonly<Record<string, string | number>>) =>
  `${base}?${Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&')}`;

const bbox = (b: JtskBox) => [b.x0, b.y0, b.x1, b.y1].map((v) => v.toFixed(2)).join(',');

export const geocodeUrl = (text: string) =>
  query(GEOCODE, { SingleLine: text, outSR: 5514, maxLocations: 6, f: 'json' });

const ruianQuery = (service: string, b: JtskBox, fields: string, shape = true) =>
  query(service, {
    geometry: bbox(b),
    geometryType: 'esriGeometryEnvelope',
    inSR: 5514,
    outSR: 5514,
    spatialRel: 'esriSpatialRelIntersects',
    outFields: fields,
    returnGeometry: String(shape),
    f: 'geojson',
  });

const PARCEL_FIELDS =
  'id,cisloparcely,druhcislovanikod,katastralniuzemi,vymeraparcely,druhpozemkukod,zpusobyvyuzitipozemku';
export const parcelsUrl = (b: JtskBox) => ruianQuery(PARCELS, b, PARCEL_FIELDS);
export const parcelPointsUrl = (b: JtskBox) => ruianQuery(PARCEL_POINTS, b, 'id');
export const areasUrl = (b: JtskBox) => ruianQuery(AREAS, b, 'kod,nazev,existujedigitalnimapa', false);
export const buildingsUrl = (b: JtskBox) => ruianQuery(BUILDINGS, b, 'kod');
export const streetsUrl = (b: JtskBox) => ruianQuery(STREETS, b, 'kod,nazev');
export const addressesUrl = (b: JtskBox) =>
  ruianQuery(ADDRESSES, b, 'cislodomovni,cisloorientacni,cisloorientacnipismeno');
export const cadastreDxfUrl = cadastreDxf;

/** Výšky DMR 5G jako TIFF; `b` jsou okraje obrazových bodů, ne jejich středy. */
export const heightsUrl = (b: JtskBox, cols: number, rows: number) =>
  query(HEIGHTS, {
    bbox: bbox(b),
    bboxSR: 5514,
    imageSR: 5514,
    size: `${cols},${rows}`,
    format: 'tiff',
    pixelType: 'F32',
    interpolation: 'RSP_BilinearInterpolation',
    f: 'image',
  });

interface Pixels {
  readonly w: number;
  readonly h: number;
}

const mapExport = (service: string, b: JtskBox, size: Pixels) =>
  query(service, {
    bbox: bbox(b),
    bboxSR: 5514,
    imageSR: 5514,
    size: `${size.w},${size.h}`,
    format: 'jpg',
    f: 'image',
  });
export const photoUrl = (b: JtskBox, size: Pixels) => mapExport(PHOTO, b, size);
export const topoUrl = (b: JtskBox, size: Pixels) => mapExport(TOPO, b, size);

const wmsMap = (b: JtskBox, size: Pixels, layers: string) => ({
  SERVICE: 'WMS',
  VERSION: '1.3.0',
  REQUEST: 'GetMap',
  LAYERS: layers,
  STYLES: '',
  CRS: 'EPSG:5514',
  BBOX: bbox(b),
  WIDTH: size.w,
  HEIGHT: size.h,
});

export const cadastreImageUrl = (b: JtskBox, size: Pixels) =>
  query(CADASTRE_IMAGE, { ...wmsMap(b, size, 'KN'), FORMAT: 'image/jpeg' });

/** Jména druhů sítí ve službě. */
const NETWORK_NAME: Readonly<Record<NetworkLayer, string>> = {
  power: 'el_ved',
  telecom: 'el_kom',
  water: 'voda',
  sewer: 'kan',
  gas: 'plyn',
  heat: 'teplo',
};
const CLEAR_PNG = { FORMAT: 'image/png', TRANSPARENT: 'TRUE' } as const;

export const networkImageUrl = (b: JtskBox, size: Pixels, layer: NetworkLayer) =>
  query(NETWORKS, { ...wmsMap(b, size, NETWORK_NAME[layer]), ...CLEAR_PNG });
export const surveyImageUrl = (b: JtskBox, size: Pixels) =>
  query(SURVEY, { ...wmsMap(b, size, 'dtm_zps_linie_body'), ...CLEAR_PNG });

/** Okolí bodu (m), na které se dotaz na údaje o síti ptá, a jeho obrázek: služba hledá pár bodů kolem středu. */
const ASK = { half: 10, px: 200 } as const;
export const networkInfoUrl = ([e, n]: JtskPoint, layers: readonly NetworkLayer[]) => {
  const names = layers.map((l) => NETWORK_NAME[l]).join(',');
  const { half, px } = ASK;
  const around = { x0: e - half, y0: n - half, x1: e + half, y1: n + half };
  return query(NETWORKS, {
    ...wmsMap(around, { w: px, h: px }, names),
    REQUEST: 'GetFeatureInfo',
    QUERY_LAYERS: names,
    I: px / 2,
    J: px / 2,
    INFO_FORMAT: 'application/json',
    FEATURE_COUNT: 10,
    FORMAT: 'image/png',
  });
};

/**
 * Stránka Nahlížení do katastru s parcelou v bodě `at`. Program ji nestahuje: otevře ji uživatel tlačítkem ve svém
 * prohlížeči, proto není mezi povolenými službami.
 */
export const cadastreViewUrl = ([e, n]: readonly [number, number]) =>
  query('https://nahlizenidokn.cuzk.gov.cz/MapaIdentifikace.aspx', {
    l: 'KN',
    x: Math.round(e),
    y: Math.round(n),
  });
