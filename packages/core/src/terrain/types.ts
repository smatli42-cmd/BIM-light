// Pozemek a terén (navrh-teren kap. 4, etapa T1a): `Model.site` je jeden na projekt a není v podlaží. Terén se
// skládá ze zdrojů v metrech S-JTSK (EPSG 5514: osa x na východ, y na sever, v ČR obojí záporné) s výškou v Bpv,
// proto se s domem ani se změnou ±0,000 nepřepisuje. Další etapy přidají druhy zdrojů (`points` zaměření,
// `manual` ručně), povinné hrany, úpravy terénu a výkopy jako nepovinná pole.
import type { Id } from '../ids/index.ts';

/** Bod S-JTSK v metrech, východ a sever (záporné hodnoty): Y = −e, X = −n. */
export type JtskPoint = readonly [e: number, n: number];

/** Výřez v S-JTSK (m). */
export interface JtskBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Odkud data jsou: ČÚZK, nebo vymyšlená (ukázka, test, ruční zápis přes AI). */
export type SiteOrigin = 'cuzk' | 'other';

/** Čtvercová síť výšek. Body jdou po řádcích od jihozápadu na východ, řádky na sever. */
export interface GridSource {
  readonly id: Id;
  readonly kind: 'grid';
  readonly origin: SiteOrigin;
  /** Den stažení RRRR-MM-DD; rok jde do uvedení zdroje („ČÚZK, orientační, 2026“). */
  readonly fetched: string;
  /** Jihozápadní bod sítě (m S-JTSK). */
  readonly x0: number;
  readonly y0: number;
  /** Vzdálenost bodů (m). */
  readonly step: number;
  readonly cols: number;
  readonly rows: number;
  /** Nejnižší výška v cm Bpv; ostatní jsou v `heights` jako rozdíl od ní. */
  readonly baseCm: number;
  /** Rozdíly výšek v cm, 16 bitů na bod, base64; 65535 = výška chybí. */
  readonly heights: string;
}

/** Zdroj terénu; T1c přidá `points` (zaměření) a `manual`. */
export type TerrainSource = GridSource;

export interface Terrain {
  /** GlobalId rostlého terénu (IfcGeographicElement TERRAIN). */
  readonly id: Id;
  readonly status: 'existing' | 'new';
  /** Zdroje odspodu: kde se kryjí, platí ten později v seznamu. */
  readonly sources: readonly TerrainSource[];
}

/** Parcela z RÚIAN. */
export interface Parcel {
  readonly id: Id;
  /** Číslo parcely, např. „2281/1“ nebo „st. 45“. */
  readonly number: string;
  /** Kód katastrálního území. */
  readonly cadastre: number;
  /** Výměra v m² podle katastru; null = služba ji nedala. */
  readonly areaM2: number | null;
  readonly origin: SiteOrigin;
  /** Obrysy (m S-JTSK), první vnější, další díry; bez opakovaného posledního bodu. */
  readonly rings: readonly (readonly JtskPoint[])[];
}

/** Letecký snímek položený na terén. */
export interface SiteImage {
  readonly id: Id;
  readonly origin: SiteOrigin;
  /** Den stažení RRRR-MM-DD. */
  readonly fetched: string;
  readonly box: JtskBox;
  /** `data:image/jpeg;base64,…`; snímek se pod svým id nikdy nemění. */
  readonly data: string;
}

/** Pozemek (IfcSite). */
export interface Site {
  readonly id: Id;
  readonly terrain?: Terrain;
  readonly parcels: readonly Parcel[];
  readonly images: readonly SiteImage[];
}
