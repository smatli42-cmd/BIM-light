// Okno Přidat podklady (navrh-situace 6.1, maketa PK1) bez obrazovky: pro který výkres, co stáhnout, kde je výřez a co
// se povedlo. Do sítě jdou jen metody search, pick, showMap a download; zadání a tažení rámečku neposílají nic.
import {
  boxAround,
  CuzkError,
  fetchAreas,
  fetchPart,
  fetchPhoto,
  fetchSiteParcels,
  insideCz,
  NO_CADASTRE_MAP,
  OUTSIDE,
  searchPlaces,
  SITE_PARTS,
  type FetchedParts,
  type Georeference,
  type Id,
  type JtskBox,
  type JtskPoint,
  type Model,
  type SitePart,
  type SitePresetKey,
} from '@bim-light/core';
import { messageOf, type Net } from '../terrain/wizard-data.ts';
import { BackdropOrder, missingText, type Job } from './add-order.ts';

export interface Got {
  readonly box: JtskBox;
  readonly parts: FetchedParts;
  /** Předvolba výkresu, kterou má pohled dostat; chybí = nechat pohled, jak je. */
  readonly preset?: SitePresetKey;
  /** Měřítko a výřez pohledu; chybí = rozhodne předvolba, nebo zůstanou. */
  readonly frame?: { readonly scale: number };
  /** Nová poloha projektu, který ji ještě neměl. */
  readonly georef?: Georeference;
}

/** Přehledná mapa v okně (m) a její body: vejde se do ní výřez C.1 i s okolím. */
const OVERVIEW = { width: 1100, depth: 1000 };
const OVERVIEW_PX = { w: 1430, h: 1300 };
export class BackdropAdder extends BackdropOrder {
  /** Roste s každým dotazem a zavřením: pozdní odpověď se zahodí. */
  private turn = 0;

  constructor(
    current: () => Model,
    viewId: Id,
    private readonly net: Net,
    today: string,
    changed: () => void,
    /** Uloží stažené do projektu jedním krokem Zpět. */
    private readonly save: (got: Got) => boolean,
  ) {
    super(current, viewId, today, changed);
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
      const done = this.jobs.filter((j) => j.state === 'ok');
      this.jobs = done;
      const todo = SITE_PARTS.filter((p) => this.want[p] && !done.some((j) => j.part === p));
      await this.findAreas(box, todo, live);
      const got: Partial<Record<SitePart, FetchedParts>> = {};
      await Promise.all(
        todo.map((p) => this.job(p, live, async () => missingText((got[p] = await this.load(p, box))))),
      );
      const saved = SITE_PARTS.filter((p) => got[p]);
      if (!live() || !saved.length) return;
      const parts = Object.assign({ ...(this.areas && { areas: this.areas }) }, ...Object.values(got));
      if (this.save(this.order(box, parts))) return;
      // Neuložené se příště stáhne znovu, jinak by okno skončilo, jako by v projektu bylo.
      this.jobs = this.jobs.filter((j) => !saved.includes(j.part));
      this.error = 'Stažená data se nepodařilo uložit, projekt se nezměnil. Stáhni je znovu.';
    });
  }

  /** Území bez digitální mapy: místo kresby stáhne její obrázek. */
  usePicture(): Promise<void> {
    const failed = (p: SitePart) => this.jobs.some((j) => j.part === p && j.state === 'fail');
    const parcels = this.want.parcels && !failed('parcels');
    this.want = { ...this.want, parcels, cadastre: false, picture: true };
    this.jobs = this.jobs.filter((j) => this.want[j.part]);
    return this.download();
  }

  private order(box: JtskBox, parts: FetchedParts): Got {
    const georef = this.placed ? null : this.georef;
    const crop = this.model.views[this.viewId]?.crop;
    return {
      box,
      parts,
      ...(this.presets && { preset: this.sheet.key }),
      ...((this.moved || (!this.presets && !crop)) && { frame: { scale: this.sheet.scale } }),
      ...(georef && { georef }),
    };
  }

  /** Všechno zaškrtnuté je v projektu. */
  get finished(): boolean {
    return (
      !this.busy && !this.error && this.jobs.length > 0 && this.jobs.every((j) => j.state === 'ok' && !j.tell)
    );
  }

  close() {
    this.turn++;
  }

  private goTo(i: number) {
    const at = this.places[i]?.at;
    if (!at) return;
    if (!insideCz(...at)) throw new CuzkError(OUTSIDE);
    const center = this.beside(at);
    Object.assign(this, { picked: i, center, home: center, place: at, map: {}, areas: null, moved: false });
  }

  private load(part: SitePart, box: JtskBox): Promise<FetchedParts> {
    const { size, sheet, areas } = this;
    return fetchPart(this.net, part, { box, size, sheet, ...(areas && { areas }) });
  }

  /** Názvy území a jestli mají digitální mapu; bez odpovědi se parcely stáhnou i tak. */
  private async findAreas(box: JtskBox, todo: readonly SitePart[], live: () => boolean) {
    if (this.areas || !(todo.includes('parcels') || todo.includes('cadastre'))) return;
    const areas = await fetchAreas(this.net, box).catch(() => null);
    if (live()) this.areas = areas;
  }

  private async loadMap(live: () => boolean) {
    const around = boxAround(this.center as JtskPoint, OVERVIEW);
    const box = this.box as JtskBox;
    const [photo, parcels] = await Promise.allSettled([
      fetchPhoto(this.net, around, OVERVIEW_PX),
      fetchSiteParcels(this.net, box),
      this.findAreas(box, ['parcels'], live),
    ]);
    if (!live()) return;
    if (photo.status === 'fulfilled') this.map.photo = { box: around, data: photo.value };
    if (parcels.status === 'fulfilled') this.map.parcels = parcels.value.parcels;
    else if (messageOf(parcels.reason) === NO_CADASTRE_MAP) this.map.parcels = [];
    if (photo.status === 'rejected') throw photo.reason;
  }

  private async job(part: SitePart, live: () => boolean, work: () => Promise<string | null>) {
    const report = (state: Job['state'], text: string, tell = false) => {
      if (!live()) return;
      this.jobs = [...this.jobs.filter((j) => j.part !== part), { part, state, text, ...(tell && { tell }) }];
      this.changed();
    };
    report('run', 'stahuji…');
    try {
      const note = await work();
      report('ok', note ?? 'staženo', !!note);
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
