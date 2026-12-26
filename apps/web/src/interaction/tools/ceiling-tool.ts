// Nástroj Podhled (docs/navrh-podhledy.md 5, P1): klik do místnosti založí podhled přes celou její plochu, nebo se
// nakreslí vlastní obrys. Hotový podhled se vybere a panel ukáže jeho nastavení; klik do místnosti, která podhled už
// má, ho jen vybere.
import { allRoomGeometry, ceilingsOver, roomsAt, type Id, type Vec2 } from '@bim-light/core';
import { ceilingDefaults, ceilingParams, showCeiling } from '../../session/ceiling-state.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool } from '../types.ts';
import { CeilingOutline } from './ceiling-outline.ts';
import type { Segment } from './wall-segment.ts';

export class CeilingTool implements Tool {
  readonly id = 'ceiling';
  private outline: CeilingOutline | null = null;

  constructor(private readonly s: Session) {}

  /** Kreslení vlastního obrysu; změna tvaru v panelu začne znovu. */
  private get own(): CeilingOutline | null {
    const { place, shape } = ceilingDefaults(this.s);
    if (place !== 'own') this.outline = null;
    else if (this.outline?.shape !== shape)
      this.outline = new CeilingOutline(this.s, (points) => this.create({ points }));
    return this.outline;
  }

  hint = (): string => this.own?.hint() ?? 'Klikněte do místnosti, podhled vyplní její obrys.';

  move(p: PointerInfo) {
    const over = roomsAt(this.s.model, this.s.view, p.world)[0] ?? null;
    const d = ceilingDefaults(this.s);
    if (d.over !== over) {
      d.over = over;
      // Druhé pole výšky v panelu se počítá ze stropu místnosti pod kurzorem.
      this.s.changed();
    }
    this.own?.move(p);
  }

  down(p: PointerInfo) {
    if (this.own) return this.own.down(p);
    if (p.button !== 0) return;
    this.move(p);
    const roomId = ceilingDefaults(this.s).over;
    if (!roomId)
      return this.s.toast('Tady není místnost. Nejdřív ji vytvořte nástrojem Místnost (N).', 'bad');
    const here = ceilingsOver(this.s.model, this.s.view, p.world)[0];
    if (here) return showCeiling(this.s, here);
    this.create({ roomId });
  }

  private create(place: { roomId: Id } | { points: Vec2[] }) {
    const own = 'points' in place;
    const at = own ? { ...place, storeyId: this.s.storeyId, status: this.s.options.newStatus } : place;
    const r = this.s.run('ceiling.create', { ...at, ...ceilingParams(this.s) });
    const id = r.ok ? r.created[0] : undefined;
    if (!id) return;
    showCeiling(this.s, id);
    this.s.toast(own ? 'Podhled s vlastním obrysem je hotový.' : 'Podhled je v celé místnosti.');
  }

  up = (p: PointerInfo) => this.own?.up(p);
  dblclick = () => this.own?.finish();
  key = (k: KeyInfo): boolean => this.own?.key(k) ?? false;
  escape = (): boolean => this.own?.escape() ?? false;
  tracker = () => this.own?.tracker() ?? null;
  segmentMenu = () => this.own?.menu() ?? null;
  setSegment = (seg: Segment) => this.own?.setSegment(seg);

  /** Místnost pod kurzorem se podbarví. */
  overlay(): Overlay {
    if (this.own) return this.own.overlay();
    const { over } = ceilingDefaults(this.s);
    const g = over && allRoomGeometry(this.s.model, this.s.view.storeyId).get(over);
    return { ghosts: g && g.state === 'ok' ? [g.outline, ...g.holes] : [] };
  }
}
