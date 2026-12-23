// Služby ČÚZK pro terén (navrh-teren 2.4 a 3.1). Adresy jsou pevné v kódu: uživatel ani AI je nezadává a jinam se
// nic neposílá. Odejde jen hledaný text a výřez mapy.
import type { JtskBox } from '../types.ts';

const HOST = 'https://ags.cuzk.gov.cz';
const RUIAN = `${HOST}/arcgis/rest/services/RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer`;
const GEOCODE = `${RUIAN}/exts/GeocodeSOE/findAddressCandidates`;
const PARCELS = `${RUIAN}/5/query`;
/** Definiční body parcel = místa čísel v katastrální mapě. */
const PARCEL_POINTS = `${RUIAN}/0/query`;
const HEIGHTS = `${HOST}/arcgis2/rest/services/dmr5g/ImageServer/exportImage`;
const PHOTO = `${HOST}/arcgis1/rest/services/ORTOFOTO/MapServer/export`;

/** Jediné adresy, na které smí platforma sáhnout. */
export const ALLOWED_SERVICES: readonly string[] = [GEOCODE, PARCELS, PARCEL_POINTS, HEIGHTS, PHOTO];

/** Je adresa jedna z povolených služeb? (celá cesta, jen parametry za otazníkem se liší) */
export const isAllowedUrl = (url: string) => ALLOWED_SERVICES.some((a) => url.startsWith(`${a}?`));

const query = (base: string, params: Readonly<Record<string, string | number>>) =>
  `${base}?${Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&')}`;

const bbox = (b: JtskBox) => [b.x0, b.y0, b.x1, b.y1].map((v) => v.toFixed(2)).join(',');

export const geocodeUrl = (text: string) =>
  query(GEOCODE, { SingleLine: text, outSR: 5514, maxLocations: 6, f: 'json' });

const parcelQuery = (service: string, b: JtskBox, fields: string) =>
  query(service, {
    geometry: bbox(b),
    geometryType: 'esriGeometryEnvelope',
    inSR: 5514,
    outSR: 5514,
    spatialRel: 'esriSpatialRelIntersects',
    outFields: fields,
    returnGeometry: 'true',
    f: 'geojson',
  });

const PARCEL_FIELDS =
  'id,cisloparcely,druhcislovanikod,katastralniuzemi,vymeraparcely,druhpozemkukod,zpusobyvyuzitipozemku';
export const parcelsUrl = (b: JtskBox) => parcelQuery(PARCELS, b, PARCEL_FIELDS);
export const parcelPointsUrl = (b: JtskBox) => parcelQuery(PARCEL_POINTS, b, 'id');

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

export const photoUrl = (b: JtskBox, size: { readonly w: number; readonly h: number }) =>
  query(PHOTO, {
    bbox: bbox(b),
    bboxSR: 5514,
    imageSR: 5514,
    size: `${size.w},${size.h}`,
    format: 'jpg',
    f: 'image',
  });
