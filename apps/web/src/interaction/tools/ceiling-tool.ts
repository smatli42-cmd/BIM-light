// Nástroj Podhled (docs/navrh-podhledy.md 5, P1): klik do místnosti založí podhled přes celou její plochu, nebo se
// nakreslí vlastní obrys. Hotový podhled se vybere a panel ukáže jeho nastavení; klik do místnosti, která podhled už
// má, ho jen vybere.
import { allRoomGeometry, ceilingsOver, roomsAt, workingViewOf, type Id } from '@bim-light/core';
import { atticFor } from '../../session/ceiling-attic.ts';
import { ceilingDefaults, ceilingParams, showCeiling } from '../../session/ceiling-state.ts';
import { islandChosen, presetParams, wordsChosen } from '../../session/ceiling-presets.ts';
import { openWords } from '../../session/ceiling-words.ts';
import { setCeilingTab } from '../../session/ceiling-tab.ts';
import { openCeilingView, showTwoWindows } from '../../session/ceiling-view.ts';
import { oneStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool } from '../types.ts';
import { CeilingOutline, type OutlineRing } from './ceiling-outline.ts';
import { IslandPlacer } from './ceiling-island.ts';
import type { Segment } from './wall-segment.ts';

type At = Record<string, unknown> & { readonly roomId?: Id };
const created = (s: Session, at: At): Id | undefined => {
  const r = s.run('ceiling.create', { ...at, ...ceilingParams(s, at.roomId) });
  return r.ok ? r.created[0] : undefined;
};

/** Nový podhled podle předlohy a hned pohled na strop s řezem pod ním (maketa); všechno je jeden krok Zpět. */
function createShown(s: Session, at: At, own: boolean) {
  const attic = atticFor(s, at.roomId);
  oneStep(s, 'Podhled', () => {
    const id = created(s, { ...at, ...presetParams(s) });
    if (!id) return;
    showCeiling(s, id);
    openCeilingView(s);
    showTwoWindows(s);
    if (wordsChosen(s)) {
      setCeilingTab(s, 'add');
      openWords(s, id);
      return s.toast('Podhled je založený. Popište, co má umět.');
    }
    // V podkroví je na řadě výška vodorovné části a předstěna, ty jsou na kartě Nastavit.
    setCeilingTab(s, attic ? 'set' : 'add');
    s.toast(
      attic
        ? 'Podhled vede po šikminách. Míry a zlomy upravíte v panelu.'
        : own
          ? 'Podhled s vlastním obrysem je hotový. Teď můžete přidat úrovně.'
          : 'Podhled je v celé místnosti. Přidejte úroveň nebo hranu.',
    );
  });
}

/** Místnosti se hledají v půdorysu podlaží: pohled na strop je sám nevybírá. */
const roomView = (s: Session) => workingViewOf(s.model, s.storeyId) ?? s.view;

export class CeilingTool implements Tool {
  readonly id = 'ceiling';
  private outline: CeilingOutline | null = null;

  private placer: IslandPlacer | null = null;

  constructor(private readonly s: Session) {}

  /** Umístění hotového ostrůvku s LED; jen když je vybraná jeho předloha. */
  private get island(): IslandPlacer | null {
    if (!islandChosen(this.s)) this.placer = null;
    else this.placer ??= new IslandPlacer(this.s);
    return this.placer;
  }

  /** Kreslení vlastního obrysu; změna tvaru v panelu začne znovu. */
  private get own(): CeilingOutline | null {
    const { place, shape } = ceilingDefaults(this.s);
    if (place !== 'own' || this.island) this.outline = null;
    else if (this.outline?.shape !== shape)
      this.outline = new CeilingOutline(this.s, (ring) => this.create(ring));
    return this.outline;
  }

  hint = (): string =>
    this.island?.hint ?? this.own?.hint() ?? 'Klikněte do místnosti, podhled vyplní její obrys.';

  move(p: PointerInfo) {
    const over = roomsAt(this.s.model, roomView(this.s), p.world)[0] ?? null;
    const d = ceilingDefaults(this.s);
    if (d.over !== over) {
      d.over = over;
      // Druhé pole výšky v panelu se počítá ze stropu místnosti pod kurzorem.
      this.s.changed();
    }
    this.island?.move(p, over);
    this.own?.move(p);
  }

  down(p: PointerInfo) {
    if (this.own) return this.own.down(p);
    if (p.button !== 0) return;
    this.move(p);
    if (this.island) return this.island.place();
    const roomId = ceilingDefaults(this.s).over;
    if (!roomId)
      return this.s.toast('Tady není místnost. Nejdřív ji vytvořte nástrojem Místnost (N).', 'bad');
    const here = ceilingsOver(this.s.model, this.s.view, p.world)[0];
    if (here) return showCeiling(this.s, here);
    this.create({ roomId });
  }

  private create(place: { roomId: Id } | OutlineRing) {
    const own = 'points' in place;
    const at: At = own ? { ...place, storeyId: this.s.storeyId, status: this.s.options.newStatus } : place;
    createShown(this.s, at, own);
  }

  up = (p: PointerInfo) => this.own?.up(p);
  dblclick = () => this.own?.finish();
  key = (k: KeyInfo): boolean => (this.island ?? this.own)?.key(k) ?? false;
  escape = (): boolean => (this.island ?? this.own)?.escape() ?? false;
  drawing = (): boolean => this.own?.drawing ?? false;
  tracker = () => (this.island ?? this.own)?.tracker() ?? null;
  segmentMenu = () => this.own?.menu() ?? null;
  setSegment = (seg: Segment) => this.own?.setSegment(seg);

  /** Místnost pod kurzorem se podbarví. */
  overlay(): Overlay {
    if (this.own) return this.own.overlay();
    if (this.island) return this.island.overlay();
    const { over } = ceilingDefaults(this.s);
    const g = over && allRoomGeometry(this.s.model, this.s.view.storeyId).get(over);
    return { ghosts: g && g.state === 'ok' ? [g.outline, ...g.holes] : [] };
  }
}
