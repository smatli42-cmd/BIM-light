// Průvodce zaměřením (navrh-teren T1c, maketa PR3) bez obrazovky: okolí z ČÚZK, poloha domu a napojení. Soubor a body
// má survey-file-work.ts. Do sítě jde jen `download`; projekt mění až vložení (survey-insert.ts).
import {
  BLEND,
  cropGrid,
  CuzkError,
  gridBox,
  gridsAtJtsk,
  houseShape,
  isPlaced,
  isSurvey,
  MAX_EDGE,
  OUTSIDE,
  placedAt,
  surveyBox,
  surveyTin,
  terrainEdges,
  toJtsk,
  type EdgeCrossing,
  type Georeference,
  type GridSource,
  type JtskPoint,
  type Model,
  type PointSource,
  type ResolvedEdge,
  type Terrain,
  type Vec2,
} from '@bim-light/core';
import { SurveyFileWork } from './survey-file-work.ts';
import { drafted } from './survey-draft.ts';
import * as D from './wizard-data.ts';

/** Okraj okolí za zaměřením (m) a největší síť výšek v jednom podkladu. */
const [ROOM, LARGEST] = [20, 390];

export class SurveyWork extends SurveyFileWork {
  shiftZ = 0;
  shiftKept = false;
  blend = BLEND;
  maxEdge = MAX_EDGE;
  ring: readonly JtskPoint[] | null = null;
  /** Rozkreslená vlastní hranice; null = nekreslí se. */
  drawing: readonly JtskPoint[] | null = null;
  want: D.Want = { parcels: true, photo: true };
  size: number | null = null;
  busy = false;
  jobs: readonly D.Job[] = [];
  area: D.Area | null = null;
  ready: D.Ready | null = null;
  house: JtskPoint | null = null;
  private zeroGiven: number | null = null;
  private turn = 0;
  private made: { key: readonly unknown[]; terrain: Terrain | null } | null = null;

  constructor(
    private readonly current: () => Model,
    private readonly net: D.Net,
    readonly today: string,
    changed: () => void,
    old: PointSource | null = null,
  ) {
    super(
      changed,
      old,
      (current().site?.terrain?.breaklines ?? []).filter((l) => old && l.sourceId === old.id),
    );
    const t = this.model.site?.terrain;
    this.shiftZ = old?.shiftZ ?? 0;
    if (!t?.sources.some(isSurvey)) return;
    this.blend = t.blend ?? BLEND;
    this.maxEdge = t.maxEdge ?? MAX_EDGE;
    this.ring = t.surveyBoundary ?? null;
  }

  protected forget() {
    [this.house, this.size, this.area, this.ready] = [null, null, null, null];
  }

  get model(): Model {
    return this.current();
  }

  // --- Okolí ---

  /** Podklady z ČÚZK: z projektu a právě stažené. */
  get grids(): GridSource[] {
    const own = this.model.site?.terrain?.sources.filter((g): g is GridSource => !isSurvey(g)) ?? [];
    return this.ready ? [...own, this.ready.grid] : own;
  }

  get ground() {
    const { grids } = this;
    const t: Terrain = { id: '', status: 'existing', sources: grids };
    return grids.length ? (e: number, n: number) => gridsAtJtsk(t, e, n) : undefined;
  }

  /** Střed a strana zaměření (m). */
  get extent(): {
    readonly center: JtskPoint;
    readonly side: number;
    readonly size: readonly [number, number];
  } | null {
    if (!this.points.length) return null;
    const b = surveyBox({ points: this.points });
    const size = [b.x1 - b.x0, b.y1 - b.y0] as const;
    return { center: [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], side: Math.max(...size), size };
  }

  /** Je pod zaměřením okolí? */
  get hasAround(): boolean {
    const { extent, ground } = this;
    return !!extent && !!ground && ground(...extent.center) !== null;
  }

  /** Nabízené velikosti okolí: jen ty, do kterých se zaměření vejde. */
  get sizes(): number[] {
    const need = (this.extent?.side ?? 0) + 2 * ROOM;
    const fit = D.SIZES.filter((m) => m >= need);
    return fit.length ? fit : [LARGEST];
  }

  get around(): number {
    const { sizes } = this;
    if (this.size !== null && sizes.includes(this.size)) return this.size;
    return sizes.find((m) => m >= 200) ?? (sizes[sizes.length - 1] as number);
  }

  setSize(m: number) {
    this.size = m;
    this.changed();
  }

  setWant(key: keyof D.Want, on: boolean) {
    this.want = { ...this.want, [key]: on };
    this.changed();
  }

  /** Stáhne okolí zaměření; odejde jen výřez mapy, nikdy soubor. */
  async download() {
    const { extent, around: size } = this;
    if (this.busy || !extent) return;
    const mine = ++this.turn;
    const live = () => mine === this.turn;
    [this.busy, this.error, this.jobs] = [true, null, []];
    this.changed();
    const { center } = extent;
    if (this.area?.center[0] !== center[0] || this.area.center[1] !== center[1]) this.area = { center };
    try {
      await this.fetch(this.area, size, live);
    } catch (e) {
      if (live()) this.error = { title: 'Okolí teď nejde stáhnout', detail: D.messageOf(e), net: true };
    }
    if (!live()) return;
    this.busy = false;
    this.changed();
  }

  private async fetch(area: D.Area, size: number, live: () => boolean) {
    await D.loadArea(this.net, area, this.want, this.today, (j) => {
      if (!live()) return;
      this.jobs = [...this.jobs.filter((x) => x.key !== j.key), j];
      this.changed();
    });
    if (!live()) return;
    const bad = this.jobs.find((j) => j.key === 'heights' && j.state === 'fail');
    if (bad) throw new CuzkError(bad.text);
    const grid = area.heights && cropGrid(area.heights, D.frameBox(area.center, size));
    if (!grid) throw new CuzkError(OUTSIDE);
    const photo = this.want.photo ? await D.framePhoto(this.net, gridBox(grid), size, area) : null;
    if (!live()) return;
    this.ready = { grid, photo, parcels: D.parcelsIn(area, grid, this.want) };
    if (this.jobs.every((j) => j.state === 'ok')) this.jobs = [];
    // S okolím jde doplnit stovky výšek a ohlásit body mimo; rozhodnutí zůstanou.
    this.read();
  }

  close() {
    this.turn++;
  }

  // --- Poloha a napojení ---

  /** Projekt už v S-JTSK leží: poloha se nemění. */
  get kept(): boolean {
    return isPlaced(this.model.project.georef);
  }

  /** Střed domu ve stavbě (mm). */
  private get homeMid(): Vec2 {
    const b = houseShape(this.model).box;
    return b ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } : { x: 0, y: 0 };
  }

  get georef(): Georeference {
    const g = { ...this.model.project.georef, elevationBpv: this.zero };
    const at = this.house ?? this.extent?.center;
    return at && !this.kept ? placedAt(g, this.homeMid, at) : g;
  }

  get houseAt(): JtskPoint | null {
    if (this.kept) return toJtsk(this.model.project.georef, this.homeMid);
    return this.house ?? this.extent?.center ?? null;
  }

  get houseRings(): JtskPoint[][] {
    return houseShape(this.model).places.map((p) => p.ring.map((q) => toJtsk(this.georef, q)));
  }

  moveHouse(p: JtskPoint) {
    if (this.kept) return;
    this.house = p;
    this.changed();
  }

  /** ±0,000: co projekt má, nebo výška terénu uprostřed domu na desetinu metru. */
  get zero(): number {
    if (this.zeroGiven !== null) return this.zeroGiven;
    const own = this.model.project.georef.elevationBpv;
    if (own) return own;
    const used = this.points.filter((p) => !p.state && p.z !== null);
    const at = this.houseAt;
    if (!at || !used.length) return 0;
    const near = used.reduce((a, b) => (Math.hypot(a.e - at[0], a.n - at[1]) <= Math.hypot(b.e - at[0], b.n - at[1]) ? a : b)); // prettier-ignore
    return Math.round(((near.z as number) + this.shiftZ) * 10) / 10;
  }

  setZero(m: number) {
    this.zeroGiven = m;
    this.changed();
  }

  setEdge(p: Partial<Pick<SurveyWork, 'blend' | 'maxEdge' | 'ring' | 'drawing' | 'shiftZ' | 'shiftKept'>>) {
    Object.assign(this, p);
    this.changed();
  }

  /** Terén, jaký po vložení bude; stejné zadání = tentýž objekt. Bez tří bodů null. */
  get terrain(): Terrain | null {
    const { result, grids, shiftZ, blend, maxEdge, ring } = this;
    if (!result || result.ask) return null;
    const key = [
      result.points,
      result.edges,
      this.model.site?.terrain,
      this.ready,
      shiftZ,
      blend,
      maxEdge,
      ring,
    ];
    if (this.made?.key.every((v, i) => v === key[i])) return this.made.terrain;
    const terrain = drafted(this, result);
    this.made = { key, terrain };
    return terrain;
  }

  /** Hrany souboru s výškami, jaké budou v terénu. */
  get edges(): readonly ResolvedEdge[] {
    const { terrain } = this;
    return terrain ? terrainEdges(terrain).filter((r) => r.line.sourceId === '') : [];
  }

  /** Kde se hrany souboru kříží. */
  get crossings(): readonly EdgeCrossing[] {
    return (this.terrain && surveyTin(this.terrain)?.crossings) ?? [];
  }

  /** Letecký snímek pod mapou: právě stažený, nebo ten z projektu. */
  get photo(): D.Photo | null {
    return this.ready?.photo ?? this.model.site?.images.find((i) => i.use !== 'plan') ?? null;
  }
}
