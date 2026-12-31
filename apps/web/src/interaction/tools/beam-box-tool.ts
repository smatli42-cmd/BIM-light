// Nástroj Kaslík na trám (navrh-rovny-podhled.md): klik na trám ho obloží. Víc trámů vedle sebe se sebere se Shiftem a Enter je
// obejde společně. Klik vedle trámu začne osu, druhý klik ji ukončí (délka a úhel číslem, Shift pravé úhly, Alt bez
// přichycení); šířka a hloubka jsou v panelu. Příkaz je vždy beamBox.create, stejně jako u AI.
import {
  beamsAt,
  dist,
  ghostEdges,
  trackerPoint,
  type Id,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import { beamBoxDefaults } from '../../session/beam-box-defaults.ts';
import { PickCycle } from '../../session/pick-cycle.ts';
import type { Session } from '../../session/session.ts';
import { LENGTH_ANGLE } from '../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { lengthAngleFields } from './slab-tool-parts.ts';
import { snapLabel } from './wall-chain.ts';

/** Kratší osa je překlep (mm), stejná mez jako v příkazu. */
const SHORTEST = 100;

export class BeamBoxTool implements Tool {
  readonly id = 'beamBox';
  /** Trámy sebrané se Shiftem. */
  private beams: Id[];
  private hover: Id | null = null;
  private start: Vec2 | null = null;
  private end: Vec2 | null = null;
  private snapRes: SnapResult | null = null;
  private last: PointerInfo | null = null;
  private length = 0;
  private angle = 0;
  private readonly cycle: PickCycle;

  constructor(private readonly s: Session) {
    this.cycle = new PickCycle(s, { single: true, verb: 'klik obloží' });
    // Trámy vybrané předem: stačí Enter nebo klik na kterýkoli z nich.
    this.beams = [...s.selection.of('beamIds')];
  }

  hint(): string {
    if (this.start)
      return 'Klikni na konec osy kaslíku (Tab / čísla: délka, úhel; Shift pravé úhly). Esc zruší.';
    if (this.beams.length)
      return `Trámů pro jeden kaslík: ${this.beams.length}. Shift+klik přidá nebo ubere další, Enter je obloží.`;
    return 'Klikni na trám. Víc trámů vedle sebe: Shift+klik a Enter. Kde trám není, klikni na začátek osy.';
  }

  move(p: PointerInfo) {
    this.last = p;
    if (!this.start) {
      this.cycle.update(
        this.s.screen.isolate ? [] : beamsAt(this.s.model, this.s.view, p.world, this.s.viewport.px(3)),
      );
      this.hover = this.cycle.current?.id ?? null;
    }
    this.snapRes = this.hover
      ? null
      : this.s.snap(p.world, { from: this.start, orthoOnly: p.shift && !!this.start, alt: p.alt });
    this.end = this.snapRes?.point ?? null;
    if (!this.start || !this.end) return;
    const { len, ang } = this.s.typed;
    const t = trackerPoint(this.start, this.end, null, { length: len, angle: ang });
    [this.length, this.angle, this.end] = [t.length, t.angleDeg, t.point];
  }

  down(p: PointerInfo) {
    if (p.button === 2) return void (this.escape() || this.s.setTool('select'));
    if (p.button !== 0) return;
    this.move(p);
    if (this.start) return this.finish();
    const id = this.hover;
    this.cycle.reset();
    if (!id) return this.begin();
    if (p.shift) return this.collect(id);
    this.clad(this.beams.includes(id) ? this.beams : [id]);
  }

  up() {}

  private collect(id: Id) {
    this.beams = this.beams.includes(id) ? this.beams.filter((x) => x !== id) : [...this.beams, id];
    this.s.changed();
  }

  private clad(beamIds: readonly Id[]) {
    if (this.s.run('beamBox.create', { beamIds: [...beamIds] }).ok) this.beams = [];
  }

  private begin() {
    if (this.beams.length || !this.end) return;
    this.start = this.end;
    clearTyped(this.s.typed);
  }

  private axis() {
    const { start, end, s } = this;
    if (!start || !end || dist(start, end) < SHORTEST) return null;
    return { storeyId: s.storeyId, start, end, ...beamBoxDefaults(s), status: s.options.newStatus };
  }

  private finish() {
    const p = this.axis();
    if (p && this.s.run('beamBox.create', p).ok) this.start = null;
    clearTyped(this.s.typed);
  }

  typedFields = () => (this.start ? LENGTH_ANGLE : null);

  key(k: KeyInfo): boolean {
    if (k.key === 'Enter' && (this.start || this.beams.length)) {
      if (this.start) this.finish();
      else this.clad(this.beams);
      return true;
    }
    if (this.start && editTyped(this.s.typed, k.key, true)) {
      if (this.last) this.move(this.last);
      return true;
    }
    if (k.key !== 'Tab' || !this.cycle.next(k.shift)) return false;
    this.hover = this.cycle.current?.id ?? null;
    return true;
  }

  drawing = () => !!this.start;

  escape(): boolean {
    this.cycle.reset();
    const busy = !!this.start || this.beams.length > 0;
    [this.start, this.beams] = [null, []];
    clearTyped(this.s.typed);
    return busy;
  }

  hoverTab() {
    return this.cycle.card;
  }

  /** Náhled: hrany kaslíku, který klik založí. Model se nemění, ať pohyb myši nepřepočítává celý dům. */
  private ghost(): Vec2[][] {
    const { model, storeyId } = this.s;
    const p = this.start && this.axis();
    if (p) {
      const { start, end, width, depth, status } = p;
      return ghostEdges(model, { storeyId, status, host: { kind: 'axis', start, end, width, depth } });
    }
    const id = this.hover;
    const beamIds = id && !this.beams.includes(id) ? [id] : this.beams;
    const beam = model.elements[beamIds[0] ?? ''];
    if (this.start || !beam) return [];
    return ghostEdges(model, {
      ...{ storeyId: beam.storeyId, status: beam.status },
      host: { kind: 'beams', beamIds },
    });
  }

  overlay(): Overlay {
    const r = this.snapRes;
    return {
      snap: r?.snap && this.end ? { point: this.end, label: snapLabel(r) } : null,
      guides: r?.guides ?? [],
      lines: this.start && this.end ? [[this.start, this.end]] : [],
      markers: this.start ? [this.start] : [],
      symbols: this.ghost(),
      ...(this.hover && { hover: [this.hover] }),
      ...(this.beams.length && { selected: this.beams }),
    };
  }

  tracker(): TrackerField[] | null {
    if (!this.start || !this.end) return null;
    return lengthAngleFields(this.start, this.end, this.s.typed, this.length, this.angle);
  }
}
