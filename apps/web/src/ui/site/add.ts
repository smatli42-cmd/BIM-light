// Okno Přidat podklady (navrh-situace 6.1, maketa PK1) bez obrazovky: pro který výkres, co stáhnout, kde je výřez a co
// se povedlo. Do sítě jdou jen metody search, pick, showMap a download; zadání a tažení rámečku neposílají nic.
import {
  backdropBytes,
  boxAround,
  CuzkError,
  dotOnPaper,
  fetchPhoto,
  fetchSiteParcels,
  houseShape,
  insideCz,
  isPlaced,
  NO_CADASTRE_MAP,
  OUTSIDE,
  photoSize,
  placedAt,
  searchPlaces,
  SHARP_DOT,
  SITE_SHEETS,
  siteCenter,
  toJtsk,
  type Georeference,
  type Id,
  type JtskBox,
  type JtskPoint,
  type Model,
  type Parcel,
  type Place,
  type SiteSheet,
  type SiteSheetKey,
} from '@bim-light/core';
import { messageOf, type Net, type Photo } from '../terrain/wizard-data.ts';

export type Part = 'parcels' | 'photo';
export interface Job {
  readonly part: Part;
  readonly state: 'run' | 'ok' | 'fail';
  readonly text: string;
}
export interface Got {
  readonly box: JtskBox;
  readonly scale: number;
  parcels?: readonly Omit<Parcel, 'id'>[];
  photo?: Photo;
  /** Nová poloha projektu, který ji ještě neměl. */
  georef?: Georeference;
}

/** Přehledná mapa v okně (m) a její body: vejde se do ní výřez C.1 i s okolím. */
const OVERVIEW = { width: 1100, depth: 1000 };
const OVERVIEW_PX = { w: 1430, h: 1300 };
/** Nejmenší a největší výřez při tažení za roh (m). */
const SIDE = [20, 1000] as const;
const PARTS: readonly Part[] = ['parcels', 'photo'];

/** Výkres podle měřítka pohledu. */
const sheetFor = (scale: number): SiteSheet =>
  SITE_SHEETS[scale >= 1000 ? 0 : scale > 250 ? 1 : 2] as SiteSheet;

export class BackdropAdder {
  sheet: SiteSheet;
  /** Rozměr výřezu (m); tažením za roh se liší od výkresu. */
  size: { readonly width: number; readonly depth: number };
  center: JtskPoint | null;
  want: Readonly<Record<Part, boolean>> = { parcels: true, photo: true };
  busy: 'search' | 'map' | 'download' | null = null;
  jobs: readonly Job[] = [];
  error: string | null = null;
  places: readonly Place[] = [];
  picked = -1;
  text = '';
  /** Mapa v okně stažená tlačítkem Ukázat mapu; do projektu nejde. */
  map: { photo?: Photo; parcels?: readonly Omit<Parcel, 'id'>[] } = {};
  /** Projekt bez polohy: stavba bude stát tady. */
  place: JtskPoint | null = null;
  /** Roste s každým dotazem a zavřením: pozdní odpověď se zahodí. */
  private turn = 0;

  constructor(
    private readonly current: () => Model,
    readonly viewId: Id,
    private readonly net: Net,
    /** Dnešní den RRRR-MM-DD. */
    readonly today: string,
    private readonly changed: () => void,
    /** Uloží stažené do projektu jedním krokem Zpět. */
    private readonly save: (got: Got) => boolean,
  ) {
    const v = this.model.views[viewId];
    this.sheet = sheetFor(v?.scale ?? 200);
    this.size = this.sheet;
    const g = this.model.project.georef;
    const f = v?.crop;
    this.center =
      f && isPlaced(g)
        ? [(f.min.x + f.max.x) / 2000 - g.sjtskY, (f.min.y + f.max.y) / 2000 - g.sjtskX]
        : siteCenter(this.model);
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
  private get georef(): Georeference | null {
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
    return backdropBytes({ ...this.sheet, ...this.size }, this.want.photo, this.want.parcels);
  }

  /** Bod snímku (m): velký výřez služba nedá jemněji. */
  get pixel(): number {
    const { w } = photoSize({ ...this.sheet, ...this.size });
    return Math.max(this.sheet.pixel, this.size.width / w);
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
    this.sheet = SITE_SHEETS.find((x) => x.key === key) ?? this.sheet;
    this.size = this.sheet;
    this.touched();
  }

  setWant(part: Part, on: boolean) {
    this.want = { ...this.want, [part]: on };
    this.touched();
  }

  moveTo(p: JtskPoint) {
    if (this.busy) return;
    this.center = p;
    this.touched();
  }

  resize(width: number, depth: number) {
    if (this.busy) return;
    const fit = (v: number) => Math.round(Math.min(SIDE[1], Math.max(SIDE[0], v)));
    this.size = { width: fit(width), depth: fit(depth) };
    this.touched();
  }

  /** Nové zadání: výsledky dřívějšího stažení už k němu nepatří. */
  private touched() {
    this.jobs = [];
    this.changed();
  }

  // --- Síť: jen Enter, výsledek hledání, Ukázat mapu a Stáhnout ---

  search(): Promise<void> {
    const text = this.text.trim();
    if (!text) return Promise.resolve();
    return this.start('search', async (live) => {
      const places = await searchPlaces(this.net, text);
      if (!live()) return;
      Object.assign(this, { places, picked: -1 });
      if (!places.length) throw new CuzkError('Nic jsem nenašel. Zkus ulici s obcí, nebo parcelu.');
      this.goTo(0);
      await this.loadMap(live);
    });
  }

  pick(i: number): Promise<void> {
    return this.start('map', async (live) => {
      this.goTo(i);
      await this.loadMap(live);
    });
  }

  showMap(): Promise<void> {
    return this.start('map', (live) => this.loadMap(live));
  }

  /** Stáhne zaškrtnuté, co se ještě nepovedlo; výpadek jednoho podkladu druhý nezahodí. */
  download(): Promise<void> {
    return this.start('download', async (live) => {
      const box = this.box as JtskBox;
      const got: Got = { box, scale: this.sheet.scale };
      const done = this.jobs.filter((j) => j.state === 'ok');
      this.jobs = done;
      const todo = PARTS.filter((p) => this.want[p] && !done.some((j) => j.part === p));
      await Promise.all(todo.map((p) => this.job(p, live, () => this.load(p, got))));
      if (!live() || !(got.parcels || got.photo)) return;
      const georef = this.placed ? null : this.georef;
      if (georef) got.georef = georef;
      if (this.save(got)) return;
      // Neuložené se příště stáhne znovu, jinak by okno skončilo, jako by v projektu bylo.
      this.jobs = this.jobs.filter((j) => !got[j.part]);
      this.error = 'Stažená data se nepodařilo uložit, projekt se nezměnil. Stáhni je znovu.';
    });
  }

  /** Všechno zaškrtnuté je v projektu. */
  get finished(): boolean {
    return !this.busy && !this.error && this.jobs.length > 0 && this.jobs.every((j) => j.state === 'ok');
  }

  close() {
    this.turn++;
  }

  private goTo(i: number) {
    const at = this.places[i]?.at;
    if (!at) return;
    if (!insideCz(...at)) throw new CuzkError(OUTSIDE);
    Object.assign(this, { picked: i, center: at, place: at, map: {} });
  }

  private async load(part: Part, got: Got) {
    if (part === 'photo') {
      const data = await fetchPhoto(this.net, got.box, photoSize({ ...this.sheet, ...this.size }));
      got.photo = { box: got.box, data };
      return;
    }
    const { parcels } = await fetchSiteParcels(this.net, got.box);
    got.parcels = parcels;
  }

  private async loadMap(live: () => boolean) {
    const around = boxAround(this.center as JtskPoint, OVERVIEW);
    const box = this.box as JtskBox;
    const [photo, parcels] = await Promise.allSettled([
      fetchPhoto(this.net, around, OVERVIEW_PX),
      fetchSiteParcels(this.net, box),
    ]);
    if (!live()) return;
    if (photo.status === 'fulfilled') this.map.photo = { box: around, data: photo.value };
    if (parcels.status === 'fulfilled') this.map.parcels = parcels.value.parcels;
    else if (messageOf(parcels.reason) === NO_CADASTRE_MAP) this.map.parcels = [];
    if (photo.status === 'rejected') throw photo.reason;
  }

  private async job(part: Part, live: () => boolean, work: () => Promise<void>) {
    const report = (state: Job['state'], text: string) => {
      if (!live()) return;
      this.jobs = [...this.jobs.filter((j) => j.part !== part), { part, state, text }];
      this.changed();
    };
    report('run', 'stahuji…');
    try {
      await work();
      report('ok', 'staženo');
    } catch (e) {
      report('fail', messageOf(e));
    }
  }

  private async start(
    what: NonNullable<BackdropAdder['busy']>,
    work: (live: () => boolean) => Promise<void>,
  ) {
    if (this.busy || (what !== 'search' && what !== 'map' && !this.center)) return;
    const mine = ++this.turn;
    const live = () => mine === this.turn;
    this.busy = what;
    this.error = null;
    this.changed();
    try {
      await work(live);
    } catch (e) {
      if (live()) this.error = messageOf(e);
    }
    if (!live()) return;
    this.busy = null;
    this.changed();
  }
}
