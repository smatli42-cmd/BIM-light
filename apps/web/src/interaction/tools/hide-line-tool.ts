// Nástroj Skrýt čáru (docs/STAV-skryt-caru.md, vzor Linework v Revitu) – stejný pro půdorys, řez i pohled. Klik na
// čáru ji skryje, klik na skrytou (červenofialová, čárkovaně) ji vrátí. Rozsah: celá, mezi průsečíky (nebo
// Shift), mezi dvěma body. Všechno jde příkazy view.hideLine a view.unhideLines, náhled dává tentýž výpočet.
import {
  lineAt,
  lineStopsAt,
  type HiddenLineInfo,
  type Id,
  type LineExtent,
  type LinePick,
  type Vec2,
} from '@bim-light/core';
import { hiddenLinesIn, hideLineState, lineDrawing, unhideLines } from '../../session/hide-line.ts';
import { objectSnapOn } from '../../session/osnap.ts';
import { SNAP_PX, type Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

/** Výkres, ve kterém nástroj pracuje. */
export interface LinePlace {
  readonly viewId: () => Id;
  /** Pixely obrazovky v mm výkresu. */
  readonly px: (n: number) => number;
}

/** Dosah kliknutí (px). */
const REACH_PX = 8;

const HINTS: Record<LineExtent, string> = {
  line: 'Klikněte na čáru, která má z výkresu zmizet. Se Shiftem zmizí jen kus mezi průsečíky.',
  crossings: 'Klikněte na čáru: zmizí jen kus mezi nejbližšími průsečíky.',
  points: 'Klikněte na začátek úseku, který má zmizet.',
};

function distance(q: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.min(1, Math.max(0, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(q.x - a.x - dx * t, q.y - a.y - dy * t);
}

const toPath = (q: Vec2, points: readonly Vec2[]): number =>
  Math.min(...points.slice(1).map((b, i) => distance(q, points[i] as Vec2, b)));

const toLine = (q: Vec2, i: HiddenLineInfo): number =>
  Math.min(...i.line.parts.map((p) => toPath(q, p.points)));

interface Target {
  readonly pick: LinePick | null;
  readonly back: HiddenLineInfo | null;
}

export class HideLineTool implements Tool {
  readonly id = 'hideLine';
  private target: Target = { pick: null, back: null };
  /** První bod úseku (rozsah mezi dvěma body). */
  private from: Vec2 | null = null;
  private snapped: Vec2 | null = null;

  constructor(
    private readonly s: Session,
    private readonly place: LinePlace = { viewId: () => s.viewId, px: (n) => s.viewport.px(n) },
  ) {}

  hint(): string {
    if (this.from) return 'Klikněte na konec úseku. Esc vrátí krok zpět.';
    if (this.target.back) return 'Kliknutím se skrytá čára vrátí.';
    return HINTS[hideLineState(this.s).extent];
  }

  private extent(p: PointerInfo): LineExtent {
    const { extent } = hideLineState(this.s);
    return extent === 'line' && p.shift ? 'crossings' : extent;
  }

  private space() {
    const viewId = this.place.viewId();
    return { viewId, drawn: lineDrawing(this.s, viewId), tolerance: this.place.px(REACH_PX) };
  }

  /** Bod úseku: konec nebo průsečík čáry v dosahu, jinak místo kurzoru. */
  private stop(p: PointerInfo): Vec2 {
    this.snapped = null;
    if (p.alt || !objectSnapOn(this.s)) return p.world;
    const { drawn, tolerance } = this.space();
    const at = this.from ?? p.world;
    const o = { extent: 'points' as const, to: p.world, tolerance: this.from ? this.near() : tolerance };
    const reach = this.place.px(SNAP_PX);
    const near = lineStopsAt(this.s.model, at, o, drawn)
      .map((q) => ({ q, d: Math.hypot(q.x - p.world.x, q.y - p.world.y) }))
      .filter((x) => x.d <= reach)
      .sort((x, y) => x.d - y.d)[0];
    this.snapped = near?.q ?? null;
    return near?.q ?? p.world;
  }

  /** První bod už na čáře leží, stačí malý dosah. */
  private near = () => this.place.px(1);

  /** Parametry příkazu pro místo kurzoru (stejné pro náhled i pro klik). */
  private params(p: PointerInfo) {
    const { viewId, tolerance } = this.space();
    if (this.from)
      return { viewId, at: this.from, extent: 'points' as const, to: this.stop(p), tolerance: this.near() };
    const extent = this.extent(p);
    // Před prvním bodem úseku se ukazuje celá čára, na které úsek bude.
    return { viewId, at: p.world, extent: extent === 'points' ? ('line' as const) : extent, tolerance };
  }

  private under(p: PointerInfo): Target {
    const { viewId, drawn, tolerance } = this.space();
    const { viewId: _v, at, ...o } = this.params(p);
    const pick = lineAt(this.s.model, viewId, at, o, drawn);
    if (this.from) return { pick, back: null };
    // Skrytá čára má přednost, jen když je kurzoru blíž než viditelná.
    const limit = pick ? Math.min(tolerance, toPath(p.world, pick.points) - 1e-3) : tolerance;
    const back = hiddenLinesIn(this.s, viewId)
      .filter((i) => i.state !== 'shown')
      .map((i) => ({ i, d: toLine(p.world, i) }))
      .filter((x) => x.d <= limit)
      .sort((x, y) => x.d - y.d)[0]?.i;
    return back ? { pick: null, back } : { pick, back: null };
  }

  move(p: PointerInfo) {
    this.snapped = null;
    this.target = this.under(p);
    if (!this.from && this.target.pick && this.extent(p) === 'points') this.stop(p);
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      if (!this.escape()) this.s.setTool('select');
      return;
    }
    if (p.button !== 0) return;
    this.move(p);
    const { pick, back } = this.target;
    const { viewId } = this.space();
    if (back) unhideLines(this.s, viewId, [back.line.id]);
    else if (pick && !this.from && this.extent(p) === 'points') {
      this.from = this.onLine(this.stop(p), pick);
      return;
    } else if (this.from && !pick) {
      this.s.toast('Úsek nemá délku. Klikněte na čáru dál od začátku úseku.', 'bad');
      return;
    } else this.s.run('view.hideLine', this.params(p));
    this.reset();
  }

  /** Průmět bodu na čáru: první bod úseku musí na čáře ležet. */
  private onLine(q: Vec2, pick: LinePick): Vec2 {
    let best = { d: Infinity, at: q };
    pick.points.slice(1).forEach((b, i) => {
      const a = pick.points[i] as Vec2;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const k = Math.min(1, Math.max(0, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const at = { x: a.x + dx * k, y: a.y + dy * k };
      const d = Math.hypot(q.x - at.x, q.y - at.y);
      if (d < best.d) best = { d, at };
    });
    return best.at;
  }

  private reset() {
    this.from = null;
    this.snapped = null;
    this.target = { pick: null, back: null };
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  drawing = (): boolean => !!this.from;

  escape(): boolean {
    if (!this.from) return false;
    this.reset();
    return true;
  }

  modelChanged() {
    this.reset();
  }

  overlay(): Overlay {
    const { pick, back } = this.target;
    const strong = back ? back.line.parts.map((p) => p.points) : pick ? [pick.points] : [];
    return {
      ...(strong.length && { strong }),
      ...(this.from && { markers: [this.from] }),
      ...(this.snapped && { snap: { point: this.snapped, label: 'konec nebo průsečík' } }),
    };
  }

  tracker(): TrackerField[] | null {
    const { pick } = this.target;
    if (!this.from || !pick) return null;
    return [{ label: 'Délka', value: `${Math.round(pick.length)}`, active: false }];
  }
}
