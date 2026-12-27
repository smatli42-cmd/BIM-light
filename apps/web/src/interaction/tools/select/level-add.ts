// Přidání úrovně do vybraného podhledu (návrh podhledů P3, maketa): klik položí výchozí velikost, tah dá vlastní rozměr
// a přichytí se ke stěně nebo na osu; vlastní obrys se kreslí po bodech společným kreslením. Zapisuje ceiling.addLevel.
import {
  boxOf,
  boxPoints,
  dragLevelBox,
  levelAt,
  snapLevelBox,
  solvedCeiling,
  tablesUnder,
  type CeilingLevelKind,
  type Id,
  type LevelBox,
  type LevelSnap,
} from '@bim-light/core';
import { openLevel } from '../../../session/ceiling-level.ts';
import { stropOn } from '../../../session/ceiling-flags.ts';
import { drawingInFront } from '../../../session/ceiling-view.ts';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { KeyInfo, Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { trackerMm } from '../../tracker-fields.ts';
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

const HINT = 'Kliknutím položíte, tažením dáte vlastní rozměr. Esc zruší.';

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
  private box: LevelBox | null = null;
  private snapped: LevelSnap | null = null;

  constructor(
    private readonly s: Session,
    private readonly ceilingId: Id,
    readonly tile: Placed,
  ) {}

  move(p: PointerInfo) {
    const solved = solvedCeiling(this.s.model, this.ceilingId);
    this.snapped = null;
    this.box = null;
    if (!solved) return;
    const from = this.start;
    if (from && Math.hypot(p.screen.x - from.screen.x, p.screen.y - from.screen.y) > DRAG_PX) {
      // Alt vypne přichycení i krok 50 mm.
      this.box = p.alt ? boxOf([from.world, p.world]) : dragLevelBox(solved.plan, from.world, p.world);
      return;
    }
    if (!levelAt(solved, p.world)) return;
    const [w, d] = SIZE[this.tile];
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
    if (!this.box) return this.s.toast('Klikněte do plochy podhledu.', 'bad');
    this.active = !added(this.s, this.ceilingId, { kind: this.tile, points: boxPoints(this.box) });
  }

  escape() {
    this.active = false;
  }

  tracker(): TrackerField[] | null {
    const b = this.box;
    if (!b) return null;
    return [
      { label: 'Šířka', value: trackerMm(b.x1 - b.x0), active: false },
      { label: 'Hloubka', value: trackerMm(b.y1 - b.y0), active: false },
    ];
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
  if (stropOn()) drawingInFront(s);
  const next = () =>
    tile === 'outline' ? new LevelOutlineMode(s, ceilingId) : new LevelPlaceMode(s, ceilingId, tile);
  tool.setMode(again ? null : next());
  s.changed();
}
