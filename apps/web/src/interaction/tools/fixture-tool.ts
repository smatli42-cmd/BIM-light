// Nástroj Zařizovací předmět (docs/navrh-zarizovaci-predmety.md kap. 6, etapa Z1): předmět se u stěny sám natočí zády
// k líci, míra na osu se píše rovnou a Enter (nebo klik) ho vloží. Tab měří z druhé strany, Mezerník otočí, Alt vloží
// volně, se Shiftem zůstane v ruce. Mísa na desku a dřez se osazují do desky nástrojem Předmět.
import {
  axisGapsBehind,
  axisValue,
  detailOf,
  fixturePreview,
  parseNumber,
  stopName,
  type AxisStop,
  type FixturePreview,
  type FixtureSpot,
  type Turn,
  type Vec2,
} from '@bim-light/core';
import { fixtureLimits } from '../../session/fixture-limits.ts';
import { fixtureHint, frontHint } from '../../session/fixture-texts.ts';
import {
  FRONT_KIND,
  fixturePlaced,
  fixtureUi,
  goesInTop,
  openFixtures,
  setFixtureUi,
} from '../../session/fixtures.ts';
import type { Session } from '../../session/session.ts';
import { type TypedField } from '../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { gapViews } from '../gap-view.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import {
  activeStop,
  DraftCache,
  placedAt,
  placeParams,
  spotUnder,
  typedSpot,
  type Placed,
} from './fixture-place.ts';
import { FrontPlacing } from './front-place.ts';
import { ItemTool } from './item-tool.ts';

/** Kótovací čára za stěnou (px od jejího vnějšího líce). */
const DIM_OFF = 34;

/** Co nástroj právě ukazuje: panel vlevo i náhled v kresbě čtou totéž. */
export interface FixtureNow {
  readonly placed: Placed;
  readonly stop: AxisStop | null;
  readonly preview: FixturePreview | null;
}

export class FixtureTool implements Tool {
  readonly id = 'fixture';
  private at: Vec2 | null = null;
  private alt = false;
  /** Místo při psaní míry: stěna, úsek i strana stojí, dokud číslo platí. */
  private held: { spot: FixtureSpot; stop: AxisStop } | null = null;
  private readonly drafts = new DraftCache();
  /** Mísa a dřez: dosavadní osazení do desky. */
  private readonly inTop: ItemTool;
  private readonly front: FrontPlacing;
  private shown: { key: string; model: unknown; now: FixtureNow | null } | null = null;

  constructor(private readonly s: Session) {
    this.inTop = new ItemTool(s, () => fixtureUi(s).item);
    this.front = new FrontPlacing(s);
    clearTyped(s.typed);
  }

  private get isFront(): boolean {
    return fixtureUi(this.s).template === FRONT_KIND;
  }

  private get top(): boolean {
    const { template } = fixtureUi(this.s);
    return !!template && goesInTop(this.s.model, template);
  }

  /** Napsaná míra; null = nic platného. */
  private typed(): number | null {
    const v = parseNumber(this.s.typed.len);
    return this.s.typed.len !== '' && v > 0 ? v : null;
  }

  private spot(): { placed: Placed; stop: AxisStop | null } | null {
    const d = this.drafts.take(this.s);
    if (!d || !this.at) return null;
    const { side } = fixtureUi(this.s);
    if (this.held) {
      const { spot, stop } = this.held;
      const v = this.typed();
      const at = v === null ? spot : typedSpot(spot, stop, v);
      return { placed: placedAt(this.s, d, this.at, at), stop: at.stops[stop.side] };
    }
    const spot = this.alt ? null : spotUnder(this.s, d, this.at);
    return { placed: placedAt(this.s, d, this.at, spot), stop: spot && activeStop(spot, side) };
  }

  /** Náhled pro kresbu i panel; počítá se jednou na polohu, míru a model. */
  now(): FixtureNow | null {
    const { s, at, alt } = this;
    if (this.top || this.isFront) return null;
    const limits = fixtureLimits();
    const { item, template, turn, side, facing } = fixtureUi(s);
    const key = JSON.stringify([
      template,
      item,
      turn,
      side,
      facing,
      at,
      alt,
      s.typed.len,
      limits,
      s.storeyId,
    ]);
    if (this.shown?.key === key && this.shown.model === s.model) return this.shown.now;
    const r = this.spot();
    const now = r && {
      ...r,
      preview: fixturePreview(r.placed.model, r.placed.item, detailOf(s.model.display, s.view), limits),
    };
    this.shown = { key, model: s.model, now };
    return now;
  }

  hint(): string {
    if (this.isFront) return frontHint(this.front.now(this.at));
    if (this.top)
      return 'Klikni na pracovní desku nebo stůl: předmět se osadí do desky i s výřezem. Mezerník otočí, Shift ho nechá v ruce, Esc zpět na druhy.';
    return fixtureHint(this.s.model, fixtureUi(this.s).template, this.now());
  }

  move(p: PointerInfo) {
    [this.at, this.alt] = [p.world, p.alt];
    if (this.top) this.inTop.move(p);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    this.move(p);
    if (!fixtureUi(this.s).template) return this.s.toast('Nejdřív vyberte v panelu vlevo druh předmětu.');
    if (!this.top) return this.place(p.shift);
    const before = this.s.model;
    this.inTop.down(p);
    if (this.s.model !== before) fixturePlaced(this.s, p.shift);
  }

  private place(keep: boolean) {
    if (this.isFront) return this.front.place(this.at) && fixturePlaced(this.s, keep);
    const r = this.spot();
    if (!r) return;
    const side = this.held?.stop.side ?? fixtureUi(this.s).side;
    if (!this.s.run('item.place', placeParams(this.s, r.placed, side)).ok) return;
    this.release();
    fixturePlaced(this.s, keep);
  }

  private release() {
    this.held = null;
    clearTyped(this.s.typed);
  }

  up() {}

  typedFields = (): readonly TypedField[] | null => (this.held ? [{ name: 'Míra', rule: 'positive' }] : null);

  key(k: KeyInfo): boolean {
    if (!fixtureUi(this.s).template) return false;
    if (this.top) return this.inTop.key(k);
    if (k.key === ' ' && !this.isFront) return this.turn();
    if (k.key === 'Enter') {
      this.place(k.shift);
      return true;
    }
    if (this.isFront) return false;
    if (k.key === 'Tab') return this.otherSide();
    return this.type(k);
  }

  /** Mezerník: pootočí předmět na místě. */
  private turn(): boolean {
    this.release();
    setFixtureUi(this.s, { turn: ((fixtureUi(this.s).turn + 90) % 360) as Turn });
    return true;
  }

  /** Tab: měří z druhé strany; rozepsaná míra se zahodí. */
  private otherSide(): boolean {
    const stop = this.spot()?.stop;
    this.release();
    if (stop) setFixtureUi(this.s, { side: stop.side === 'left' ? 'right' : 'left' });
    return true;
  }

  private type(k: KeyInfo): boolean {
    if (k.ctrl || k.key === '-') return false;
    const was = this.held ? null : this.spot();
    if (!this.held && !was?.placed.spot) return false;
    if (!editTyped(this.s.typed, k.key, false)) return false;
    if (was?.placed.spot && was.stop) this.held = { spot: was.placed.spot, stop: was.stop };
    if (this.s.typed.len === '') this.release();
    return true;
  }

  /** Esc: zahodí rozepsanou míru, pak se vrátí na druhy, z nabídky teprve na Výběr. */
  escape(): boolean {
    if (this.held) {
      this.release();
      return true;
    }
    if (!fixtureUi(this.s).template) return false;
    openFixtures(this.s);
    return true;
  }

  overlay(): Overlay {
    if (this.top) return this.inTop.overlay();
    if (this.isFront) return this.front.overlay(this.at);
    const now = this.now();
    if (!now?.preview) return {};
    const { symbol, outline, axis, front } = now.preview;
    const { spot } = now.placed;
    return {
      ghosts: [outline],
      symbols: symbol,
      ...(spot && { axes: [axis] }),
      ...(front && {
        dashed: [front.ring],
        notes: [{ at: middle(front.ring), text: `volno ${front.need}` }],
      }),
      ...(spot && { tempDims: this.dims(spot, now.stop) }),
    };
  }

  private dims(spot: FixtureSpot, stop: AxisStop | null) {
    const { s } = this;
    const gaps = axisGapsBehind(s.model, spot, s.viewport.px(DIM_OFF));
    return gapViews(s, 'fixture', gaps, []).map((v, i) => {
      const own = gaps[i]?.side === stop?.side;
      return own ? { ...v, active: true, text: s.typed.len || v.text } : v;
    });
  }

  /** Na oblouku kóta není, míru ukazuje řádek u kurzoru. */
  tracker(): readonly TrackerField[] | null {
    if (this.top) return this.inTop.tracker();
    const now = this.now();
    const { spot } = now?.placed ?? {};
    if (!now?.stop || !spot?.line.arc) return null;
    const value = this.s.typed.len || String(Math.round(axisValue(now.stop, spot.t)));
    return [{ label: `Osa od ${stopName(this.s.model, now.stop)}`, value, active: true }];
  }
}

const middle = (ring: readonly Vec2[]): Vec2 => ({
  x: ring.reduce((a, p) => a + p.x, 0) / ring.length,
  y: ring.reduce((a, p) => a + p.y, 0) / ring.length,
});
