// Nástroj Trám v půdorysu (S4a, klávesa J; Archicad Beam, Revit Structural Framing): klik začátek, klik
// konec osy; výška začátku a konce nad podlažím z info boxu (základ 12). Body se přichytávají ke stěnám,
// deskám, hranám střechy (pozednice = ref. čára, hřeben, nároží) a k jiným trámům; Tab / čísla = délka
// a úhel, Shift = jen pravé úhly, Alt vypne přichytávání. Po trámu pokračuje další od konce (řetěz jako
// u stěny – krokve se kreslí po jedné, Esc přeruší). V okně řezu se kreslí ve skutečné výšce (interaction/section/beam-tool.ts).
import { dist, roofsAt, trackerPoint, type SnapResult, type Vec2 } from '@bim-light/core';
import { beamPlaceDefaults } from '../../session/beam-place-defaults.ts';
import {
  beamCreateParams,
  beamDefaults,
  cycleVAlign,
  effectiveVAlign,
  planBeamPoints,
  V_ALIGN_SHORT,
} from '../../session/beam-defaults.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { beam3DHint } from '../../view3d/beam-3d.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { LENGTH_ANGLE } from '../../session/typed-check.ts';
import { newElementTempViews } from '../element-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { lengthAngleFields } from './slab-tool-parts.ts';
import { snapLabel } from './wall-chain.ts';

export class BeamTool implements Tool {
  readonly id = 'beam';
  private start: Vec2 | null = null;
  /** Model při prvním kliku; po hotovém trámu Zpět vrací trám, ne navázaný začátek. */
  private from: object | null = null;
  private end: Vec2 | null = null;
  private snapRes: SnapResult | null = null;
  private last: PointerInfo | null = null;
  private length = 0;
  private angle = 0;

  constructor(private readonly s: Session) {}

  hint(): string {
    if (is3DFocused(this.s)) return beam3DHint(this.s);
    return this.start
      ? `Klikni na konec trámu (Tab / čísla: délka, úhel; Shift pravé úhly; mezerník: čára = ${V_ALIGN_SHORT[effectiveVAlign(this.s)]}). Esc ukončí.`
      : 'Klikni na začátek trámu. Výšky konců nad podlažím nastav v info boxu; v okně řezu se kreslí ve skutečné výšce.';
  }

  move(p: PointerInfo) {
    this.last = p;
    this.snapRes = this.s.snap(p.world, { from: this.start, orthoOnly: p.shift, alt: p.alt });
    let e = this.snapRes.point;
    if (this.start) {
      const tr = trackerPoint(this.start, e, null, { length: this.s.typed.len, angle: this.s.typed.ang });
      this.length = tr.length;
      this.angle = tr.angleDeg;
      e = tr.point;
    }
    this.end = e;
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      if (!this.escape()) this.s.setTool('select');
      return;
    }
    if (p.button !== 0) return;
    this.move(p);
    this.place();
  }

  private place() {
    const e = this.end;
    if (!e) return;
    if (!this.start) {
      this.start = e;
      this.from = this.s.model;
      clearTyped(this.s.typed);
      return;
    }
    if (dist(this.start, e) < 10) return;
    const [a, b] = planBeamPoints(this.s, this.start, e);
    const r = this.s.run(
      'beam.create',
      beamCreateParams(this.s, a, b, this.s.storeyId, this.roofUnder(this.start)),
    );
    if (r.ok) this.start = e;
    clearTyped(this.s.typed);
  }

  /** Vaznice „pod krokvemi“: střecha nad prvním bodem (výška ze střechy). */
  private roofUnder(p: Vec2): string | undefined {
    if (beamDefaults(this.s).role !== 'purlin' || !beamPlaceDefaults(this.s).underRoof) return undefined;
    return roofsAt(this.s.model, this.s.view, p, 0)[0];
  }

  up() {}

  typedFields = () => (this.start ? LENGTH_ANGLE : null);

  key(k: KeyInfo): boolean {
    if (k.key === ' ') {
      cycleVAlign(this.s);
      if (this.last) this.move(this.last);
      return true;
    }
    if (k.key === 'Enter' && this.start) {
      this.place();
      return true;
    }
    if (this.start && editTyped(this.s.typed, k.key, true)) {
      if (this.last) this.move(this.last);
      return true;
    }
    return false;
  }

  drawing = () => !!this.start && this.from === this.s.model;

  escape(): boolean {
    if (!this.start) return false;
    this.start = null;
    clearTyped(this.s.typed);
    return true;
  }

  /** Náhled trámu: model po příkazu beam.create (stejný výpočet jako kresba). */
  private preview() {
    if (!this.start || !this.end || dist(this.start, this.end) < 10) return null;
    const [a, b] = planBeamPoints(this.s, this.start, this.end);
    return this.s.editor.preview('beam.create', beamCreateParams(this.s, a, b));
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const snap = r?.snap && this.end ? { point: this.end, label: snapLabel(r) } : null;
    const previewModel = this.preview();
    const line: [Vec2, Vec2][] = this.start && this.end ? [[this.start, this.end]] : [];
    return {
      snap,
      guides: r?.guides ?? [],
      lines: line,
      markers: this.start ? [this.start] : [],
      previewModel,
      tempDims: newElementTempViews(this.s, previewModel),
    };
  }

  tracker(): TrackerField[] | null {
    if (!this.start || !this.end) return null;
    return lengthAngleFields(this.start, this.end, this.s.typed, this.length, this.angle);
  }
}
