// Zadání okna Přidat podklady (navrh-situace 6.1, maketa PK1): pro který výkres, co stáhnout a kde je výřez. Tahle část
// nemá přístup k síti – výběr výkresu, zaškrtnutí ani tažení rámečku nemůžou nic poslat.
import {
  boxAround,
  dotOnPaper,
  fromPlan,
  houseShape,
  isPlaced,
  NETWORK_NAMES,
  NO_CADASTRE_MAP,
  noDigitalMap,
  partBytes,
  partPixels,
  placedAt,
  planFrame,
  planOf,
  SHARP_DOT,
  SHEET_PARTS,
  SITE_PARTS,
  SITE_SHEETS,
  siteCenter,
  siteSheetOf,
  toJtsk,
  type CadastreArea,
  type FetchedParts,
  type Georeference,
  type Id,
  type JtskBox,
  type JtskPoint,
  type Model,
  type Parcel,
  type Place,
  type SitePart,
  type SiteSheet,
  type SiteSheetKey,
} from '@bim-light/core';
import type { Photo } from '../terrain/wizard-data.ts';

export interface Job {
  readonly part: SitePart;
  readonly state: 'run' | 'ok' | 'fail';
  readonly text: string;
  /** Hotové, ale uživatel si má přečíst proč něco chybí: okno se samo nezavře. */
  readonly tell?: boolean;
}

/** Druhy sítí, které technická mapa ve výřezu nemá. */
export const missingText = ({ noNetworks }: FetchedParts): string | null =>
  noNetworks?.length
    ? `V technické mapě tu není: ${noNetworks.map((l) => NETWORK_NAMES[l].toLowerCase()).join(', ')}. To neznamená, že tu síť není.`
    : null;
/** Nejmenší a největší výřez při tažení za roh (m). */
const SIDE = [20, 1000] as const;

const sizeOf = ({ width, depth }: SiteSheet) => ({ width, depth });
/** Výkres podle měřítka pohledu. */
const sheetFor = (scale: number): SiteSheet =>
  SITE_SHEETS[scale >= 1000 ? 0 : scale > 250 ? 1 : 2] as SiteSheet;

type Want = Readonly<Record<SitePart, boolean>>;
const wantFor = (key: SiteSheetKey): Want =>
  Object.fromEntries(SITE_PARTS.map((p) => [p, SHEET_PARTS[key].includes(p)])) as Want;

export abstract class BackdropOrder {
  sheet: SiteSheet;
  /** Rozměr výřezu (m); tažením za roh se liší od výkresu. */
  size: { readonly width: number; readonly depth: number };
  /** Střed výřezu. */
  center: JtskPoint | null;
  /** Kolem čeho stojí mapa v okně. */
  home: JtskPoint | null;
  want: Want;
  busy: 'search' | 'map' | 'download' | null = null;
  jobs: readonly Job[] = [];
  error: string | null = null;
  places: readonly Place[] = [];
  picked = -1;
  text = '';
  /** Mapa v okně stažená tlačítkem Ukázat mapu; do projektu nejde. */
  map: { photo?: Photo; parcels?: readonly Omit<Parcel, 'id'>[] } = {};
  /** Katastrální území výřezu; zná je až po dotazu. */
  areas: readonly CadastreArea[] | null = null;
  /** Projekt bez polohy: stavba bude stát tady. */
  place: JtskPoint | null = null;
  /** Uživatel rámeček posunul nebo zvětšil. */
  protected moved = false;
  /** Pohled dostane předvolbu výkresu: je nový, nebo si uživatel výkres vybral. */
  protected presets: boolean;
  constructor(
    private readonly current: () => Model,
    readonly viewId: Id,
    /** Dnešní den RRRR-MM-DD. */
    readonly today: string,
    protected readonly changed: () => void,
  ) {
    const v = this.model.views[viewId];
    const plan = planOf(v ?? {});
    this.sheet = plan.preset ? siteSheetOf(plan.preset) : sheetFor(v?.scale ?? 200);
    this.size = sizeOf(this.sheet);
    this.want = wantFor(this.sheet.key);
    this.presets = !plan.preset && !plan.backdrops.length && !v?.crop;
    const g = this.model.project.georef;
    const f = v?.crop;
    this.center =
      f && isPlaced(g)
        ? fromPlan(planFrame(g, plan), { x: (f.min.x + f.max.x) / 2, y: (f.min.y + f.max.y) / 2 })
        : this.beside(siteCenter(this.model));
    this.home = this.center;
  }

  /** Střed výřezu, ve kterém stavba není pod razítkem. */
  protected beside(house: JtskPoint | null): JtskPoint | null {
    return house && [house[0] + this.sheet.shift, house[1]];
  }

  get model(): Model {
    return this.current();
  }

  get placed(): boolean {
    return isPlaced(this.model.project.georef);
  }

  get box(): JtskBox | null {
    return this.center && boxAround(this.center, this.size);
  }

  /** Přehledová mapa v okně už je stažená. */
  get overview(): boolean {
    return !!this.map.photo;
  }

  /** Červený obrys na mapě: řešené pozemky, jinak stavba (S-JTSK). */
  get subject(): readonly (readonly JtskPoint[])[] {
    const own = (this.model.site?.parcels ?? []).filter((p) => p.role === 'subject');
    if (own.length) return own.flatMap((p) => p.rings);
    const g = this.georef;
    return g ? houseShape(this.model).places.map((p) => p.ring.map((q) => toJtsk(g, q))) : [];
  }

  /** Poloha projektu, jaká bude po stažení. */
  protected get georef(): Georeference | null {
    const g = this.model.project.georef;
    if (this.placed) return g;
    const b = houseShape(this.model).box;
    const at = b ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } : { x: 0, y: 0 };
    return this.place && placedAt(g, at, this.place);
  }

  /** Parcely známé v okně: z projektu a z Ukázat mapu. */
  get knownParcels(): readonly Pick<Parcel, 'rings' | 'number' | 'cadastre'>[] {
    return this.map.parcels ?? this.model.site?.parcels ?? [];
  }

  /** Snímky do mapy v okně, odspodu od největšího. */
  get pictures(): readonly Photo[] {
    const own = [...(this.model.site?.images ?? []), ...(this.map.photo ? [this.map.photo] : [])];
    return own.filter((i) => i.data).sort((a, b) => b.box.x1 - b.box.x0 - (a.box.x1 - a.box.x0));
  }

  get bytes(): number {
    return SITE_PARTS.reduce((n, p) => n + (this.want[p] ? partBytes(p, this.size, this.sheet) : 0), 0);
  }

  /** Proč tu katastrální mapa nemůže být ostrá; null = digitální je, nebo se to ještě neví. */
  get noMap(): string | null {
    if (this.areas?.length) return noDigitalMap(this.areas);
    return this.map.parcels && !this.map.parcels.length ? NO_CADASTRE_MAP : null;
  }

  /** Bod snímku nebo topografické mapy (m): velký výřez služba nedá jemněji. */
  get pixel(): number {
    const part = this.want.photo ? 'photo' : 'map';
    const { w } = partPixels(part, this.size, this.sheet);
    return Math.max(part === 'photo' ? this.sheet.pixel : this.sheet.mapPixel, this.size.width / w);
  }

  /** Bod snímku na papíře (mm) a je-li ostrý. */
  get dot(): { readonly mm: number; readonly sharp: boolean } {
    const mm = dotOnPaper({ pixel: this.pixel, scale: this.sheet.scale });
    return { mm, sharp: mm < SHARP_DOT };
  }

  // --- Zadání: nic neposílá ---

  setText(text: string) {
    this.text = text;
  }

  setSheet(key: SiteSheetKey) {
    this.sheet = siteSheetOf(key);
    this.size = sizeOf(this.sheet);
    this.want = wantFor(key);
    this.presets ||= key !== planOf(this.model.views[this.viewId] ?? {}).preset;
    if (!this.moved) this.center = this.beside(this.place ?? siteCenter(this.model)) ?? this.center;
    this.home = this.center;
    this.touched();
  }

  setWant(part: SitePart, on: boolean) {
    this.want = { ...this.want, [part]: on };
    this.touched();
  }

  moveTo(p: JtskPoint) {
    if (this.busy) return;
    this.center = p;
    this.moved = true;
    this.touched();
  }

  resize(width: number, depth: number) {
    if (this.busy) return;
    const fit = (v: number) => Math.round(Math.min(SIDE[1], Math.max(SIDE[0], v)));
    this.size = { width: fit(width), depth: fit(depth) };
    this.moved = true;
    this.touched();
  }

  /** Nové zadání: výsledky dřívějšího stažení už k němu nepatří. */
  private touched() {
    this.jobs = [];
    this.areas = null;
    this.changed();
  }
}
