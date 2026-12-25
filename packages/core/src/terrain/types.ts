// Pozemek a terén (navrh-teren kap. 4, etapa T1a): `Model.site` je jeden na projekt a není v podlaží. Terén se
// skládá ze zdrojů v metrech S-JTSK (EPSG 5514: osa x na východ, y na sever, v ČR obojí záporné) s výškou v Bpv,
// proto se s domem ani se změnou ±0,000 nepřepisuje. Zaměření geodeta je v survey-types.ts. Povinné hrany jsou
// v breakline-types.ts. Další etapy přidají úpravy terénu a výkopy jako nepovinná pole.
import type { SiteLimits } from '../site-plan/limits/types.ts';
import type { Id } from '../ids/index.ts';
import type { Breakline } from './breakline-types.ts';
import type { PointSource } from './survey-types.ts';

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

/** Zdroj terénu: síť výšek, nebo zaměření geodeta. */
export type TerrainSource = GridSource | PointSource;

export interface Terrain {
  /** GlobalId rostlého terénu (IfcGeographicElement TERRAIN). */
  readonly id: Id;
  readonly status: 'existing' | 'new';
  /** Zdroje: sítě odspodu (kde se kryjí, platí ta později), za nimi zaměření – uvnitř jeho hranice platí jen ono. */
  readonly sources: readonly TerrainSource[];
  /** Terénní hrany, zídky a obrubníky: trojúhelníky terénu přes ně nepřejdou. */
  readonly breaklines?: readonly Breakline[];
  /** Hranice zaměření (m S-JTSK); chybí = obal bodů. */
  readonly surveyBoundary?: readonly JtskPoint[];
  /** Pás kolem zaměření (m), ve kterém se výškový rozdíl rozpustí; chybí = 10, 0 = bez úprav (schod). */
  readonly blend?: number;
  /** Nejdelší hrana trojúhelníku na okraji zaměření (m); chybí = 15. */
  readonly maxEdge?: number;
}

/** Vztah parcely ke stavbě (navrh-situace 6.6): řešený, dotčený, sousední pozemek. */
export type ParcelRole = 'subject' | 'affected' | 'neighbour';
export const PARCEL_ROLES: readonly ParcelRole[] = ['subject', 'affected', 'neighbour'];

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
  /** Místo čísla v katastrální mapě (definiční bod); chybí = program ho najde uvnitř parcely. */
  readonly labelAt?: JtskPoint;
  /** Den stažení RRRR-MM-DD; chybí = stažená s terénem dřívější verzí. */
  readonly fetched?: string;
  /** Kód druhu pozemku a způsobu využití podle katastru (site-plan/land.ts). */
  readonly landKind?: number;
  readonly landUse?: number;
  /** Vztah ke stavbě; chybí = okolní parcela. */
  readonly role?: ParcelRole;
  /** Čím je pozemek stavbou dotčený, slovy uživatele; chybí = doplní program (site-plan/relation.ts). */
  readonly effect?: string;
  /** Vlastník: píše ho jen uživatel (`site.updateParcel`), program ho nikdy nestahuje. */
  readonly owner?: string;
}

/** Katastrální území ve výřezu parcel. */
export interface CadastreArea {
  readonly code: number;
  readonly name: string;
  /** Má území digitální katastrální mapu? */
  readonly digital: boolean;
}

/** Tvar značky katastrální mapy: čáry v mm na papíře kolem bodu vložení. */
export type MapSymbol = readonly (readonly JtskPoint[])[];

/** Značka v katastrální mapě (druh pozemku, budova). */
export interface MapMark {
  /** Klíč tvaru v `CadastreMap.symbols`. */
  readonly symbol: string;
  readonly at: JtskPoint;
}

/** Kresba katastrální mapy ve výřezu (navrh-situace 3.2): co k hranicím parcel z RÚIAN chybí. */
export interface CadastreMap {
  readonly origin: SiteOrigin;
  readonly fetched: string;
  /** Den, ke kterému katastr mapu vydal; chybí = neznámý. */
  readonly dated?: string;
  readonly box: JtskBox;
  /** Vnitřní kresba (m S-JTSK): obrysy budov a předměty mapy. */
  readonly lines: readonly (readonly JtskPoint[])[];
  readonly marks: readonly MapMark[];
  readonly symbols: Readonly<Record<string, MapSymbol>>;
  /** Budovy: obrysy, první vnější, další díry. */
  readonly buildings: readonly (readonly (readonly JtskPoint[])[])[];
}

/** Názvy ulic a adresy z RÚIAN ve výřezu. */
export interface SiteNames {
  readonly origin: SiteOrigin;
  readonly fetched: string;
  readonly box: JtskBox;
  /** Osa ulice; název se píše podél ní. */
  readonly streets: readonly { readonly name: string; readonly line: readonly JtskPoint[] }[];
  /** Číslo domu („560/37“) u definičního bodu adresy. */
  readonly addresses: readonly { readonly text: string; readonly at: JtskPoint }[];
}

/** Druh vedení technické infrastruktury: síť z technické mapy i přípojka nakreslená v programu. */
export type NetworkLayer = 'power' | 'telecom' | 'water' | 'sewer' | 'gas' | 'heat';
export const NETWORK_LAYERS: readonly NetworkLayer[] = ['power', 'telecom', 'water', 'sewer', 'gas', 'heat'];

/**
 * Druh obrázku situace: letecký snímek (chybí), topografická mapa, obrázek katastrální mapy, polohopis a inženýrská síť
 * z digitální technické mapy.
 */
export type SiteImageKind = 'map' | 'cadastre' | 'survey' | 'network';
export const SITE_IMAGE_KINDS: readonly SiteImageKind[] = ['map', 'cadastre', 'survey', 'network'];

/** Obrázek: letecký snímek na terénu, nebo podklad situace. */
export interface SiteImage {
  readonly id: Id;
  readonly origin: SiteOrigin;
  /** Den stažení RRRR-MM-DD. */
  readonly fetched: string;
  readonly box: JtskBox;
  /** `data:image/jpeg;base64,…`, u technické mapy průhledné PNG; snímek se pod svým id nikdy nemění. */
  readonly data: string;
  /** `plan` = jen podklad situace; chybí = snímek terénu ve 3D (v situaci ho jde zapnout také). */
  readonly use?: 'plan';
  /** Chybí = letecký snímek. */
  readonly kind?: SiteImageKind;
  /** Druh sítě na obrázku (`kind: 'network'`). */
  readonly layer?: NetworkLayer;
}

/** Přípojka, nebo přeložka stávající sítě. */
export type UtilityPurpose = 'connection' | 'relocation';
export const UTILITY_PURPOSES: readonly UtilityPurpose[] = ['connection', 'relocation'];

/** Vedení nakreslené v programu (IfcPipeSegment, IfcCableSegment). Délka a dotčené pozemky se počítají. */
export interface SiteUtility {
  readonly id: Id;
  readonly kind: NetworkLayer;
  readonly purpose: UtilityPurpose;
  /** Trasa (m S-JTSK). */
  readonly points: readonly JtskPoint[];
  /** Jmenovitý průměr potrubí (mm). */
  readonly dn?: number;
  /** Hloubka dna pod povrchem (m). */
  readonly depth?: number;
  /** Řádek tabulky ochranných pásem (site-plan/zones.ts); chybí = první pro daný druh. */
  readonly zoneKey?: string;
  /** Pásmo na každou stranu zadané ručně (m); chybí = podle předpisu. */
  readonly zone?: number;
}

/** Snímek položený na terén ve 3D (podklady situace na terénu neleží). */
export const terrainPhoto = (site: Site | undefined): SiteImage | undefined =>
  site?.images.find((i) => i.use !== 'plan');

/** Pozemek (IfcSite). */
export interface Site {
  readonly id: Id;
  readonly terrain?: Terrain;
  readonly parcels: readonly Parcel[];
  /** Výřez, ze kterého parcely jsou – podle něj se kontrolují změny; chybí = okolí terénu. */
  readonly parcelsBox?: JtskBox;
  readonly images: readonly SiteImage[];
  /** Území ve výřezu parcel (název do tabulky a uvedení zdroje). */
  readonly areas?: readonly CadastreArea[];
  readonly cadastre?: CadastreMap;
  readonly names?: SiteNames;
  /** Přípojky a přeložky nakreslené v programu. */
  readonly utilities?: readonly SiteUtility[];
  /** Ochrany a omezení v místě stavby. */
  readonly limits?: SiteLimits;
}
