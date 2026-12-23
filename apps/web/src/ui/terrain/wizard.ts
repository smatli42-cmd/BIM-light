// Průvodce Vložit terén (navrh-teren 3.1, maketa PR1, PR3, PR4) bez obrazovky: co je zadané, co se stáhlo a co se
// vloží. Do sítě jde jen z metod search (Enter), pick (výsledek hledání), retry a download (Stáhnout);
// zadání, velikost a tažení rámečku neposílají nic. Projekt mění až okno příkazem `terrain.create`.
import {
  cropGrid,
  CuzkError,
  gridBox,
  gridHeightAt,
  houseShape,
  insideCz,
  isPlaced,
  OUTSIDE,
  placedAt,
  searchPlaces,
  toJtsk,
  type Georeference,
  type GridSource,
  type JtskPoint,
  type Model,
  type Place,
  type Vec2,
} from '@bim-light/core';
import * as D from './wizard-data.ts';

export class TerrainWizard {
  step: 1 | 2 = 1;
  text = '';
  places: readonly Place[] = [];
  picked = -1;
  /** Střed rámečku = dům; null = ještě není kde. */
  center: JtskPoint | null = null;
  size: D.AreaSize = 200;
  want: D.Want = { parcels: true, photo: true };
  busy = false;
  jobs: readonly D.Job[] = [];
  error: { readonly title: string; readonly detail: string; readonly retry: boolean } | null = null;
  area: D.Area | null = null;
  ready: D.Ready | null = null;
  /** Nadmořská výška ±0,000 (m). */
  zero = 0;
  /** Roste s každým dotazem a zavřením: pozdní odpověď se zahodí. */
  private turn = 0;
  /** Rámeček stojí tam, kde projekt už leží: přesná poloha projektu se nemění. */
  private kept: boolean;
  /** Místo vybrané hledáním, ne jen posunutý rámeček: ±0,000 projektu tam neplatí. */
  private elsewhere = false;
  /** ±0,000 zadané v kroku 2 zůstane i po Zpět. */
  private zeroGiven = false;
  /** Poslední hledání selhalo: Zkusit znovu hledá, nestahuje dřívější oblast. */
  private lost = false;
  private cropped: { key: readonly unknown[]; grid: GridSource | null } | null = null;

  constructor(
    /** Model teď: projekt se může změnit i při otevřeném okně (Zpět, AI). */
    private readonly current: () => Model,
    private readonly net: D.Net,
    /** Dnešní den RRRR-MM-DD. */
    private readonly today: string,
    private readonly changed: () => void,
  ) {
    const g = this.model.project.georef;
    this.kept = isPlaced(g);
    if (this.kept) this.center = toJtsk(g, this.house);
  }

  private get model(): Model {
    return this.current();
  }

  /** Střed domu ve stavbě (mm); bez stěn počátek. */
  get house(): Vec2 {
    const b = houseShape(this.model).box;
    return b ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } : { x: 0, y: 0 };
  }

  /** Poloha projektu, jaká bude po vložení. */
  get georef(): Georeference {
    const g = { ...this.model.project.georef, elevationBpv: this.zero };
    return this.center && !this.kept ? placedAt(g, this.house, this.center) : g;
  }

  /** Obrysy domu v S-JTSK pro mapu. */
  get houseRings(): JtskPoint[][] {
    return houseShape(this.model).places.map((p) => p.ring.map((q) => toJtsk(this.georef, q)));
  }

  /** Výšky v rámečku; stejný rámeček = tentýž objekt. */
  get grid(): GridSource | null {
    const { center, size } = this;
    const h = this.area?.heights;
    if (!h || !center) return null;
    const key = [h, center, size];
    if (!this.cropped?.key.every((v, i) => v === key[i]))
      this.cropped = { key, grid: cropGrid(h, D.frameBox(center, size)) };
    return this.cropped.grid;
  }

  /** Terén pod domem (m Bpv). */
  get houseRange(): readonly [number, number] | null {
    const { grid, center } = this;
    return grid && center ? D.rangeUnder(grid, this.georef, center, houseShape(this.model).box) : null;
  }

  /** Rok stažení do uvedení zdroje. */
  get year(): string {
    return this.today.slice(0, 4);
  }

  get bytes(): number {
    return this.grid ? D.addedBytes(this.grid, this.area, this.want, this.size) : 0;
  }

  // --- Zadání: nic neposílá ---

  setText(text: string) {
    this.text = text;
  }

  setSize(size: D.AreaSize) {
    this.size = size;
    if (this.center) this.center = this.clamp(this.center);
    this.changed();
  }

  setWant(key: keyof D.Want, on: boolean) {
    this.want = { ...this.want, [key]: on };
    this.changed();
  }

  /** Tažení rámečku; zůstává ve stažené oblasti. */
  moveTo(p: JtskPoint) {
    if (!this.area || this.busy) return;
    this.center = this.clamp(p);
    this.kept = false;
    this.changed();
  }

  setZero(m: number) {
    this.zero = m;
    this.zeroGiven = true;
    this.changed();
  }

  back() {
    this.step = 1;
    this.ready = null;
    this.changed();
  }

  private clamp([e, n]: JtskPoint): JtskPoint {
    const a = this.area;
    if (!a) return [e, n];
    // Metr navíc na každé straně: rámeček se zarovná na body služby.
    const room = (D.AREA - this.size) / 2 - 2;
    const near = (v: number, c: number) => Math.min(c + room, Math.max(c - room, v));
    return [near(e, a.center[0]), near(n, a.center[1])];
  }

  // --- Síť: jen Enter, výsledek hledání, Zkusit znovu a Stáhnout ---

  /** Enter v hledání: najde místa a ukáže okolí prvního z nich. */
  search(): Promise<void> {
    const text = this.text.trim();
    if (!text) return Promise.resolve();
    return this.start(async (live) => {
      this.lost = true;
      const places = await searchPlaces(this.net, text);
      if (!live()) return;
      this.lost = false;
      this.places = places;
      this.picked = -1;
      if (places.length) await this.show(0, live);
      else this.fail('Nic jsem nenašel', 'Zkus ulici s obcí, nebo parcelu: „Vinohrady 2281/1“.', false);
    });
  }

  /** Jiný výsledek hledání. */
  pick(i: number): Promise<void> {
    return i === this.picked ? Promise.resolve() : this.start((live) => this.show(i, live));
  }

  /** Zkusit znovu po výpadku: hledání, nebo jen to, co se nestáhlo. */
  retry(): Promise<void> {
    return this.area && !this.lost ? this.start((live) => this.load(live)) : this.search();
  }

  /** Stáhnout a pokračovat: doplní, co chybí, a připraví data do projektu. */
  download(): Promise<void> {
    if (!this.center) return Promise.resolve();
    return this.start(async (live) => {
      if (!this.area) this.area = { center: this.center as JtskPoint };
      if (!this.area.heights || (this.want.parcels && !this.area.parcels)) await this.load(live);
      const { area, grid } = this;
      if (!live() || !area?.heights) return;
      if (!grid) throw new CuzkError(OUTSIDE);
      const photo = this.want.photo ? await D.framePhoto(this.net, gridBox(grid), this.size, area) : null;
      if (!live()) return;
      this.ready = { grid, photo, parcels: D.parcelsIn(area, grid, this.want) };
      if (!this.zeroGiven) this.zero = this.zeroFor(grid);
      this.jobs = [];
      this.step = 2;
    });
  }

  /** Zavření okna: rozběhlé odpovědi se zahodí. */
  close() {
    this.turn++;
  }

  private async start(work: (live: () => boolean) => Promise<void>) {
    if (this.busy) return;
    const mine = ++this.turn;
    const live = () => mine === this.turn;
    this.busy = true;
    this.error = null;
    this.jobs = [];
    this.changed();
    try {
      await work(live);
    } catch (e) {
      const text = D.messageOf(e);
      const out = text === OUTSIDE;
      if (live())
        this.fail(
          out ? 'Mimo Českou republiku' : 'Teď to nejde stáhnout',
          `${text} Projekt se nezměnil.`,
          !out,
        );
    }
    if (!live()) return;
    this.busy = false;
    this.changed();
  }

  private fail(title: string, detail: string, retry: boolean) {
    this.error = { title, detail, retry };
  }

  private async show(i: number, live: () => boolean) {
    const place = this.places[i];
    if (!place) return;
    if (!insideCz(...place.at)) throw new CuzkError(OUTSIDE);
    this.picked = i;
    this.center = place.at;
    this.kept = false;
    this.elsewhere = true;
    this.zeroGiven = false;
    this.area = { center: place.at };
    await this.load(live);
  }

  private async load(live: () => boolean) {
    const area = this.area as D.Area;
    await D.loadArea(this.net, area, this.want, this.today, (j) => {
      if (!live()) return;
      this.jobs = [...this.jobs.filter((x) => x.key !== j.key), j];
      this.changed();
    });
    if (!live()) return;
    const bad = this.jobs.find((j) => j.key === 'heights' && j.state === 'fail');
    if (bad?.text === OUTSIDE) {
      [this.area, this.center, this.jobs] = [null, null, []];
      throw new CuzkError(OUTSIDE);
    }
    if (bad) this.fail('Výšky teď nejdou stáhnout', 'Chyba je na straně služby. Projekt se nezměnil.', true);
    else if (this.jobs.every((j) => j.state === 'ok')) this.jobs = [];
  }

  /** ±0,000: co už projekt má; na novém místě výška terénu uprostřed domu na desetinu metru. */
  private zeroFor(grid: GridSource): number {
    const own = this.model.project.georef.elevationBpv;
    if (own && !(this.elsewhere && isPlaced(this.model.project.georef))) return own;
    const [e, n] = this.center as JtskPoint;
    return Math.round((gridHeightAt(grid, e, n) ?? 0) * 10) / 10;
  }

  /** Parametry příkazu `terrain.create`; před stažením null. */
  params() {
    return this.ready && { ...D.dataParams(this.ready, this.today), georef: this.georef };
  }
}
