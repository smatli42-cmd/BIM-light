// Přidání úrovně do vybraného podhledu (návrh podhledů P3, maketa): klik položí výchozí velikost, tah dá vlastní rozměr
// a přichytí se ke stěně nebo na osu; vlastní obrys se kreslí po bodech společným kreslením. Zapisuje ceiling.addLevel.
import {
  boxOf,
  boxPoints,
  dragLevelBox,
  levelAt,
  rectTrackerPoint,
  snapLevelBox,
  solvedCeiling,
  tablesUnder,
  type CeilingLevelKind,
  type Id,
  type LevelBox,
  type LevelSnap,
} from '@bim-light/core';
import { openLevel } from '../../../session/ceiling-level.ts';
import { drawingInFront } from '../../../session/ceiling-view.ts';
import type { Session } from '../../../session/session.ts';
import { refuseFields, WIDTH_DEPTH } from '../../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../../session/ui-state.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { KeyInfo, Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { rectFields } from '../slab-tool-parts.ts';
import { CeilingOutline, type OutlineRing } from '../ceiling-outline.ts';
import { SelectTool } from './select-tool.ts';

/** Dlaždice úrovní z makety; vlastní obrys je sníženina, která se kreslí po bodech. */
export type LevelTile = CeilingLevelKind | 'outline';
type Placed = Exclude<LevelTile, 'band' | 'outline'>;

/** Velikost, kterou položí klik (mm). */
const SIZE: Readonly<Record<Placed, readonly [number, number]>> = {
  drop: [1800, 900],
  island: [1800, 900],
  raise: [2400, 1500],
};

const HINT =
  'Kliknutím položíte, tažením dáte vlastní rozměr. Šířku můžete napsat (Tab = hloubka). Esc zruší.';

function added(s: Session, ceilingId: Id, p: Record<string, unknown>): boolean {
  const r = s.run('ceiling.addLevel', { ceilingId, ...p });
  const id = r.ok ? r.created[0] : undefined;
  if (id) openLevel(s, ceilingId, id);
  return !!id;
}

/** Obdélníková úroveň klikem nebo tahem. */
export class LevelPlaceMode implements Mode {
  active = true;
  readonly hint = HINT;
  private start: PointerInfo | null = null;
  private last: PointerInfo | null = null;
  private box: LevelBox | null = null;
  private snapped: LevelSnap | null = null;

  constructor(
    private readonly s: Session,
    private readonly ceilingId: Id,
    readonly tile: Placed,
  ) {
    clearTyped(s.typed);
  }

  /** Napsaná šířka a hloubka; bez čísla rozměr z tahu nebo výchozí. */
  private sized(w: number, d: number): readonly [number, number] {
    const { len, ang } = this.s.typed;
    const r = rectTrackerPoint({ x: 0, y: 0 }, { x: w, y: d }, { width: len, depth: ang });
    return [r.width, r.depth];
  }

  move(p: PointerInfo) {
    this.last = p;
    const solved = solvedCeiling(this.s.model, this.ceilingId);
    this.snapped = null;
    this.box = null;
    if (!solved) return;
    const from = this.start;
    if (from && Math.hypot(p.screen.x - from.screen.x, p.screen.y - from.screen.y) > DRAG_PX) {
      // Alt vypne přichycení i krok 50 mm.
      const free = p.alt ? boxOf([from.world, p.world]) : dragLevelBox(solved.plan, from.world, p.world);
      const [w, d] = this.sized(free.x1 - free.x0, free.y1 - free.y0);
      // Napsaný rozměr jde od rohu, kde tah začal.
      const x0 = p.world.x < from.world.x ? free.x1 - w : free.x0;
      const y0 = p.world.y < from.world.y ? free.y1 - d : free.y0;
      this.box = { x0, y0, x1: x0 + w, y1: y0 + d };
      return;
    }
    if (!levelAt(solved, p.world)) return;
    const [w, d] = this.sized(...SIZE[this.tile]);
    const { x, y } = p.world;
    const box = { x0: x - w / 2, y0: y - d / 2, x1: x + w / 2, y1: y + d / 2 };
    if (!p.alt) this.snapped = snapLevelBox(solved, tablesUnder(this.s.model, solved), box);
    this.box = this.snapped?.box ?? box;
  }

  down(p: PointerInfo): boolean {
    if (p.button !== 0) this.escape();
    else {
      this.move(p);
      this.start = p;
    }
    return true;
  }

  up(p: PointerInfo) {
    if (!this.start) return;
    this.move(p);
    this.start = null;
    this.place();
  }

  private place() {
    if (!this.box) return this.s.toast('Klikněte do plochy podhledu.', 'bad');
    if (refuseFields(this.s, WIDTH_DEPTH)) return;
    this.active = !added(this.s, this.ceilingId, { kind: this.tile, points: boxPoints(this.box) });
    if (!this.active) clearTyped(this.s.typed);
  }

  /** Číslo jde do Šířky, Tab přepne na Hloubku, Enter položí úroveň pod kurzorem. */
  key(k: KeyInfo): boolean {
    const used = k.key === 'Enter' && !!this.box;
    if (used) this.place();
    else if (k.ctrl || !editTyped(this.s.typed, k.key, true)) return false;
    else if (this.last) this.move(this.last);
    return true;
  }

  escape() {
    clearTyped(this.s.typed);
    this.active = false;
  }

  tracker(): TrackerField[] | null {
    const b = this.box;
    if (!b) return null;
    return rectFields('rect', [{ x: b.x0, y: b.y0 }], { x: b.x1, y: b.y1 }, this.s.typed, 0);
  }

  overlay(): Overlay {
    const b = this.box;
    const label = this.snapped?.label;
    return {
      ghosts: b ? [boxPoints(b)] : [],
      guides: this.snapped?.guides ?? [],
      snap: b && label ? { point: { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }, label } : null,
    };
  }
}

/** Vlastní obrys úrovně po bodech, úsečkách a obloucích. */
export class LevelOutlineMode implements Mode {
  active = true;
  readonly tile = 'outline';
  private readonly draw: CeilingOutline;

  constructor(s: Session, ceilingId: Id) {
    const done = (ring: OutlineRing) => {
      this.active = !added(s, ceilingId, { kind: 'drop', name: 'Vlastní obrys', ...ring });
    };
    this.draw = new CeilingOutline(s, done, 'polygon');
  }

  get hint() {
    return this.draw.hint();
  }
  move = (p: PointerInfo) => this.draw.move(p);
  up = (p: PointerInfo) => this.draw.up(p);
  down(p: PointerInfo): boolean {
    this.draw.down(p);
    return true;
  }
  dblclick = () => void this.draw.finish();
  key = (k: KeyInfo): boolean => this.draw.key(k);
  escape() {
    this.active = false;
  }
  overlay = (): Overlay => this.draw.overlay();
  tracker = () => this.draw.tracker();
}

/** Dlaždice, podle které se teď umísťuje; null = nic se nepřidává. */
export function addingLevel(s: Session): LevelTile | null {
  const mode = s.tool instanceof SelectTool ? s.tool.running : null;
  return mode instanceof LevelPlaceMode || mode instanceof LevelOutlineMode ? mode.tile : null;
}

/** Klik na dlaždici: pás vznikne hned (druhý jen ukáže ten, co už tu je), ostatní se umístí v půdorysu. */
export function pickLevelTile(s: Session, ceilingId: Id, tile: LevelTile) {
  if (tile === 'band') {
    const band = s.model.ceilings[ceilingId]?.levels?.find((l) => l.kind === 'band');
    if (!band) return void added(s, ceilingId, { kind: 'band' });
    openLevel(s, ceilingId, band.id);
    return s.toast('Pás po obvodu už tu je. Změňte jeho šířku nebo výšku.');
  }
  const { tool } = s;
  if (!(tool instanceof SelectTool)) return;
  const again = addingLevel(s) === tile;
  drawingInFront(s);
  const next = () =>
    tile === 'outline' ? new LevelOutlineMode(s, ceilingId) : new LevelPlaceMode(s, ceilingId, tile);
  tool.setMode(again ? null : next());
  s.changed();
}
