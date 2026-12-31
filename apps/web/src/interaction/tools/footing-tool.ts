// Nástroj Základy – pas (Z1, Z2, maketa N1): klik na stěnu založí pod ní pas příkazem footing.create, náhled ukáže
// jeho obrys ještě před klikem, Tab přepne typ; klik na volné místo začne čáru samostatného pasu (footing-line.ts). Je-li otevřené okno Založit pod stěnami, kreslí náhled všech pasů
// a s „Vybrat stěny v půdorysu“ klik stěnu do výběru přidá nebo ubere.
import {
  allWallGeometry,
  footingCandidate,
  footingLength,
  footingTypeOptions,
  footingUnder,
  wallsAt,
  type FootingSolved,
  type Id,
  type Vec2,
} from '@bim-light/core';
import {
  closeUnderWalls,
  footingDefaults,
  footingParams,
  newFootingType,
  openFoundationPlan,
  plannedFootings,
  plannedOutlines,
  underWalls,
  underWallsParams,
  wallTitle,
} from '../../session/footing-state.ts';
import { ownOutlines } from '../../session/footing-outlines.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool } from '../types.ts';
import { FootingLine } from './footing-line.ts';
import { wallsUnder } from './select/under.ts';
import type { Segment } from './wall-segment.ts';

export class FootingTool implements Tool {
  readonly id = 'footing';
  private over: Id | null = null;
  private readonly line: FootingLine;

  constructor(private readonly s: Session) {
    this.line = new FootingLine(s, () => this.made());
  }

  hint(): string {
    const u = underWalls(this.s);
    if (u?.picking) return 'Klikni na stěny, které mají dostat základ. Esc ukončí výběr.';
    if (u) return 'Najeď na řádek, stěna se ukáže v půdorysu.';
    if (this.line.drawing) return this.line.hint();
    if (footingDefaults(this.s).method === 'line')
      return 'Klikni začátek pasu (přichytává se; Alt vypne). Tab přepne typ, Esc konec.';
    return 'Klikni na nosnou stěnu, nebo začni čáru. Tab přepne typ, Esc konec.';
  }

  /** Stěna pod kurzorem; v půdorysu základů stěny vidět nejsou, ale pas se pod ně dá přidat i tam. */
  private wallAt(p: PointerInfo): Id | null {
    if (this.s.view.kind !== 'foundation') return wallsUnder(this.s, p)[0] ?? null;
    const all = [...allWallGeometry(this.s.model, this.s.storeyId).values()];
    return wallsAt(all, p.world, this.s.viewport.px(2))[0] ?? null;
  }

  /** Kreslí se čára, nebo by ji klik začal (metoda Volná čára, volné místo). */
  private get lining(): boolean {
    return !underWalls(this.s) && (this.line.drawing || !this.over);
  }

  move(p: PointerInfo) {
    const u = underWalls(this.s);
    const free = !u && (this.line.drawing || footingDefaults(this.s).method === 'line');
    this.over = free ? null : this.wallAt(p);
    if (this.lining) this.line.move(p);
    if (!u?.picking) return;
    const next = this.over ? [this.over] : [];
    if (next[0] === u.hover[0]) return;
    u.hover = next;
    this.s.changed();
  }

  down(p: PointerInfo) {
    if (p.button === 2) this.line.end();
    if (p.button !== 0) return;
    const u = underWalls(this.s);
    if (u) return u.picking ? this.pick(this.wallAt(p)) : undefined;
    this.move(p);
    if (!this.over) return this.line.down(p);
    if (this.s.run('footing.create', footingParams(this.s, this.over)).ok) this.made();
  }

  /** Základy se v půdorysu podlaží nekreslí: hláška nabídne půdorys základů. */
  private made() {
    if (this.s.view.kind === 'foundation') return;
    const type = newFootingType(this.s);
    const { storeyId } = this.s;
    this.s.toast(`Pas ${type?.mark ?? ''} je v půdorysu základů.`, 'ok', {
      label: 'Otevřít',
      run: () => openFoundationPlan(this.s, storeyId),
    });
  }

  /** Klik v půdorysu při výběru stěn do okna. */
  private pick(wallId: Id | null) {
    const u = underWalls(this.s);
    if (!u || !wallId) return;
    if (footingUnder(this.s.model, wallId)) return void this.s.toast('Pod stěnou už základ je.', 'bad');
    if (!u.picked.delete(wallId)) u.picked.add(wallId);
    this.s.changed();
  }

  up() {}
  dblclick = () => this.line.end();
  segmentMenu = () => this.line.menu();
  setSegment = (seg: Segment) => this.line.setSegment(seg);
  history = (dir: 'undo' | 'redo'): boolean => dir === 'undo' && this.line.back();
  drawing = () => this.line.drawing;

  typedFields = () => this.line.typedFields();

  key(k: KeyInfo): boolean {
    if (this.line.key(k)) return true;
    if (k.key !== 'Tab' || underWalls(this.s)) return false;
    const list = footingTypeOptions(this.s.model);
    const at = list.findIndex((t) => t.ref === newFootingType(this.s)?.ref);
    const next = list[(at + (k.shift ? list.length - 1 : 1)) % list.length];
    if (next) footingDefaults(this.s).typeRef = next.ref;
    this.s.changed();
    return true;
  }

  escape(): boolean {
    const u = underWalls(this.s);
    if (!u) return this.line.escape();
    if (u.picking) {
      u.picking = false;
      u.hover = [];
      this.s.changed();
    } else closeUnderWalls(this.s);
    return true;
  }

  private walls(ids: readonly Id[]): Vec2[][] {
    const all = allWallGeometry(this.s.model, this.s.storeyId, this.s.view.cutPlane);
    return ids.flatMap((id) => (all.get(id)?.outlines ?? []).map((o) => [...o]));
  }

  /** Pas, který klik založí (náhled příkazu), nebo null. */
  private next(): FootingSolved | null {
    if (!this.over || footingUnder(this.s.model, this.over)) return null;
    return plannedFootings(this.s, 'footing.create', footingParams(this.s, this.over))[0] ?? null;
  }

  overlay(): Overlay {
    const u = underWalls(this.s);
    if (u) {
      return {
        ghosts: this.walls(u.hover),
        dashed: plannedOutlines(this.s, 'foundation.createUnderWalls', underWallsParams(this.s, u)),
        selected: u.hover,
      };
    }
    // Základy se v půdorysu podlaží nekreslí; nástroj ukáže, kde už jsou.
    const here = this.s.view.kind === 'foundation' ? [] : ownOutlines(this.s.model, this.s.storeyId);
    if (this.lining) {
      const o = this.line.overlay();
      return { ...o, dashed: [...here, ...(o.dashed ?? [])] };
    }
    const id = this.over;
    const free = id && !footingUnder(this.s.model, id) ? footingParams(this.s, id) : null;
    return {
      ghosts: this.over ? this.walls([this.over]) : [],
      dashed: [...here, ...plannedOutlines(this.s, 'footing.create', free)],
    };
  }

  tracker = () => this.line.tracker();

  bubble() {
    const wall = this.over ? this.s.model.elements[this.over] : undefined;
    if (!wall || wall.category !== 'wall' || underWalls(this.s)) return null;
    const title = wallTitle(footingCandidate(this.s.model, wall));
    const next = this.next();
    const mark = newFootingType(this.s)?.mark ?? '';
    const length = next && Math.round(footingLength(next)).toLocaleString('cs-CZ');
    if (footingUnder(this.s.model, wall.id)) return { title, text: 'základ už má' };
    return { title, text: next ? `pas ${mark}, délka osy ${length} mm` : `pas ${mark}` };
  }
}
