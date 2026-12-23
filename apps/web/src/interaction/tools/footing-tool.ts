// Nástroj Základy – pas (Z1, maketa N1): klik na stěnu založí pod ní pas příkazem footing.create, náhled ukáže jeho
// obrys ještě před klikem, Tab přepne typ. Je-li otevřené okno Založit pod stěnami, kreslí náhled všech pasů
// a s „Vybrat stěny v půdorysu“ klik stěnu do výběru přidá nebo ubere.
import {
  allWallGeometry,
  footingCandidate,
  footingLength,
  footingTypeOptions,
  footingUnder,
  foundation,
  mergedOutline,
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
  underWalls,
  underWallsParams,
  wallTitle,
} from '../../session/footing-state.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool } from '../types.ts';
import { wallsUnder } from './select/under.ts';

/** Vnější i vnitřní obrysy pasů (sloučené, bez dělicích čar). */
const outlines = (list: readonly FootingSolved[]): Vec2[][] =>
  mergedOutline(list.flatMap((f) => f.bodies)).flatMap((p) => [[...p.outer], ...p.holes.map((h) => [...h])]);

export class FootingTool implements Tool {
  readonly id = 'footing';
  private over: Id | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    const u = underWalls(this.s);
    if (u?.picking) return 'Klikni na stěny, které mají dostat základ. Esc ukončí výběr.';
    if (u) return 'Najeď na řádek, stěna se ukáže v půdorysu.';
    return 'Klikni na nosnou stěnu. Tab přepne typ, Esc konec.';
  }

  /** Stěna pod kurzorem; v půdorysu základů stěny vidět nejsou, ale pas se pod ně dá přidat i tam. */
  private wallAt(p: PointerInfo): Id | null {
    if (this.s.view.kind !== 'foundation') return wallsUnder(this.s, p)[0] ?? null;
    const all = [...allWallGeometry(this.s.model, this.s.storeyId).values()];
    return wallsAt(all, p.world, this.s.viewport.px(2))[0] ?? null;
  }

  move(p: PointerInfo) {
    this.over = this.wallAt(p);
    const u = underWalls(this.s);
    if (!u?.picking) return;
    const next = this.over ? [this.over] : [];
    if (next[0] === u.hover[0]) return;
    u.hover = next;
    this.s.changed();
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const wallId = this.wallAt(p);
    const u = underWalls(this.s);
    if (u) return u.picking ? this.pick(wallId) : undefined;
    if (!wallId) return void this.s.toast('Klikni na stěnu, pod kterou má být pas.', 'bad');
    const type = newFootingType(this.s);
    const r = this.s.run('footing.create', footingParams(this.s, wallId));
    if (!r.ok) return;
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

  key(k: KeyInfo): boolean {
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
    if (!u) return false;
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
      const list = plannedFootings(this.s, 'foundation.createUnderWalls', underWallsParams(this.s, u));
      return {
        ghosts: this.walls(u.hover),
        dashed: outlines(list),
        selected: u.hover,
      };
    }
    // Základy se v půdorysu podlaží nekreslí; nástroj ukáže, kde už jsou.
    const own = foundation(this.s.model).filter((f) => f.footing.storeyId === this.s.storeyId);
    const here = this.s.view.kind === 'foundation' ? [] : outlines(own);
    const next = this.next();
    return {
      ghosts: this.over ? this.walls([this.over]) : [],
      dashed: [...here, ...(next ? outlines([next]) : [])],
    };
  }

  tracker() {
    return null;
  }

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
