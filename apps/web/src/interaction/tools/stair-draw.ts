// Kreslení stopy schodiště čárou se šířkou (navrh-schodiste-2 2.3, rozhodnutí C1, C4, doplňky E1, E2):
// první klik = nástup na čáře (levý okraj / osa / pravý okraj podle polohy čáry), každý další klik = konec
// ramene přesně v kliknutém bodě; podesta za ramenem vznikne sama podle směru dalšího kliku. Konec ramene se
// chytá na celé stupně, na líce stěn, hranu desky a hranu otvoru ve stropě. Ukládá se stopa ze zón (stair.create › footprint).
import {
  allStairs,
  drawnZones,
  flightLine,
  flightStops,
  formatLength,
  lengthTo,
  nextFlight,
  openingOutlinesAbove,
  slabOutlinesAt,
  snapFlightLength,
  stairGeometry,
  type DrawnFlight,
  type DrawSettings,
  type Model,
  type StairZone,
  type Vec2,
} from '@bim-light/core';
import { stairDefaults, stairPresetParams, stairZoneParams } from '../../session/stair-defaults.ts';
import type { Session } from '../../session/session.ts';
import type { TrackerField } from '../types.ts';

const SNAP_PX = 12;

export interface ToolSteps {
  readonly risers: number;
  readonly riser: number;
  readonly tread: number;
}

/** Mezipaměť stupňů pro týž model a stejné volby nástroje (fronta R1207-1: dřív kostra 3–4× na pohyb myši). */
const stepsCache = new WeakMap<Model, { key: string; v: ToolSteps | null }>();

/** Stupně nového schodiště podle typu a výšky podlaží (zkušební rovné schodiště, jednou pro model a volby). */
export function newStairSteps(s: Session): ToolSteps | null {
  const p = { ...stairPresetParams(s, { x: 0, y: 0 }, 0), shape: 'straight' };
  const key = JSON.stringify(p);
  const c = stepsCache.get(s.model);
  if (c && c.key === key) return c.v;
  const m = s.editor.preview('stair.createPreset', p);
  const st = m && allStairs(m).find((x) => !s.model.stairs[x.id]);
  const g = m && st ? stairGeometry(m, st) : null;
  const v = g && typeof g !== 'string' ? g.steps : null;
  stepsCache.set(s.model, { key, v });
  return v;
}

const treadsOf = (f: DrawnFlight, b: number) =>
  Math.max(1, Math.round(Math.hypot(f.end[0].x - f.start[0].x, f.end[0].y - f.start[0].y) / b));

/** Délka ramene na celé stupně, nejvýš `rest` stupnic. Jeden zbylý stupeň nejde nakreslit jako další rameno
 *  (to má aspoň dva), proto ho poslední rameno vezme s sebou. */
function wholeSteps(length: number, rest: number, tread: number): number {
  return Math.round(length / tread) >= rest - 1 ? rest * tread : length;
}

export class StairDrawing {
  first: Vec2 | null = null;
  flights: DrawnFlight[] = [];
  cur: DrawnFlight | null = null;
  stop: string | null = null;
  private stopCache: { m: Model; key: string; v: ReturnType<typeof flightStops> } | null = null;

  constructor(private readonly s: Session) {}

  settings(): DrawSettings {
    const d = stairDefaults(this.s);
    return { width: d.width, lineAt: d.lineAt, landingDepth: d.width, gap: d.gap, corner: d.corner };
  }

  /** Výšky už nakreslených ramen (rameno s k stupnicemi má k + 1 výšek). */
  done(b: number): number {
    return this.flights.reduce((n, f) => n + treadsOf(f, b) + 1, 0);
  }

  /** Poslední bod čáry (pro přichytávání úhlu a délky). */
  lastPoint(): Vec2 | null {
    const f = this.flights[this.flights.length - 1];
    return f ? flightLine(f, this.settings().lineAt)[1] : this.first;
  }

  private stops(start: readonly [Vec2, Vec2], dir: Vec2) {
    const key = `${start[0].x},${start[0].y},${dir.x},${dir.y}`;
    const c = this.stopCache;
    if (c && c.m === this.s.model && c.key === key) return c.v;
    const { model, storeyId } = this.s;
    const holes = openingOutlinesAbove(model, storeyId);
    const v = flightStops(start, dir, this.s.geometry(), holes, slabOutlinesAt(model, storeyId));
    this.stopCache = { m: this.s.model, key, v };
    return v;
  }

  /** Rozpracované rameno ke kurzoru e (délka zadaná číslem, zarážka, nebo celé stupně). */
  update(e: Vec2, typed: number | null) {
    this.cur = null;
    this.stop = null;
    if (!this.first) return;
    const set = this.settings();
    const prev = this.flights[this.flights.length - 1] ?? null;
    const probe = nextFlight(prev, this.first, e, set, null);
    const steps = newStairSteps(this.s);
    if (!probe || !steps) return;
    const raw = lengthTo(probe.start, probe.dir, e, set.lineAt);
    let length = typed ?? raw;
    if (typed === null) {
      const tol = this.s.viewport.px(SNAP_PX);
      const r = snapFlightLength(raw, steps.tread, this.stops(probe.start, probe.dir), tol);
      const rest = steps.risers - this.done(steps.tread) - 1;
      length = r.label || rest < 1 ? r.length : wholeSteps(r.length, rest, steps.tread);
      this.stop = r.label;
    }
    this.cur = nextFlight(prev, this.first, e, set, length);
  }

  /** Stopa z nakreslených ramen (a rozpracovaného). */
  zones(withCur = true): StairZone[] {
    const all = withCur && this.cur ? [...this.flights, this.cur] : this.flights;
    return drawnZones(all, this.settings().corner);
  }

  command(withCur = true) {
    const z = this.zones(withCur);
    return z.length ? { name: 'stair.create', params: stairZoneParams(this.s, z) } : null;
  }

  /** Klik: nástup, nebo konec ramene; true = všechny stupně jsou nakreslené (schodiště je hotové). */
  place(e: Vec2): boolean {
    if (!this.first) {
      this.first = e;
      return false;
    }
    if (!this.cur) return false;
    this.flights.push(this.cur);
    this.cur = null;
    const steps = newStairSteps(this.s);
    return !!steps && this.done(steps.tread) >= steps.risers;
  }

  undo(): boolean {
    if (this.flights.length) this.flights.pop();
    else if (this.first) this.first = null;
    else return false;
    this.cur = null;
    return true;
  }

  reset() {
    this.first = null;
    this.flights = [];
    this.cur = null;
  }

  /** Čára nástroje: body čáry na koncích ramen (osa / okraj podle polohy čáry). */
  line(): [Vec2, Vec2][] {
    const at = this.settings().lineAt;
    const all = this.cur ? [...this.flights, this.cur] : this.flights;
    return all.map((f) => flightLine(f, at));
  }

  /** E1: zbývající stupně šedě rovně za koncem rozpracovaného ramene. */
  pending(): Vec2[][] {
    const steps = newStairSteps(this.s);
    const f = this.cur;
    if (!f || !steps) return [];
    const b = steps.tread;
    const left = steps.risers - this.done(b) - treadsOf(f, b) - 1;
    const at = (p: Vec2, k: number) => ({ x: p.x + f.dir.x * k, y: p.y + f.dir.y * k });
    return Array.from({ length: Math.max(0, left) }, (_, i) => [
      at(f.end[0], i * b),
      at(f.end[1], i * b),
      at(f.end[1], (i + 1) * b),
      at(f.end[0], (i + 1) * b),
    ]);
  }

  /** E1: tracker „stupně 9 / 18 · b · h · 2h + b · délka“. */
  tracker(typed: string): TrackerField[] | null {
    const steps = newStairSteps(this.s);
    const f = this.cur;
    if (!f || !steps) return null;
    const L = Math.hypot(f.end[0].x - f.start[0].x, f.end[0].y - f.start[0].y);
    const k = treadsOf(f, steps.tread);
    const b = L / k;
    const h = steps.riser;
    const n = this.done(steps.tread) + k + 1;
    return [
      { label: 'Stupně', value: `${n} / ${steps.risers}`, active: false },
      { label: 'b', value: formatLength(b), active: false },
      { label: 'h', value: formatLength(h), active: false },
      { label: '2h + b', value: formatLength(2 * h + b), active: false },
      { label: 'Délka', value: typed || formatLength(L), active: true },
    ];
  }
}
