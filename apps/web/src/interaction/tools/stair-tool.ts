// Nástroj Schodiště (katalog-schodiste 45, navrh-schodiste-2 2.3, rozhodnutí C1, C4, doplňky E1, E2).
// Metoda Výstupní čárou: čára se šířkou na levém okraji / v ose / na pravém okraji (Mezerník přepíná, info
// box); klik nástup, každý další klik = konec ramene přesně tam, podesta za ním vznikne sama podle směru
// dalšího kliku; jakmile jsou nakreslené všechny stupně, schodiště se vytvoří samo (Enter / dvojklik dřív).
// Konec ramene se chytá na celé stupně, líce stěn, hranu desky a otvoru ve stropě; zbylé stupně jsou šedě (E1).
// Ukládá stopu ze zón (stair.create › footprint). Metoda Předvolba: klik nástup, druhý klik směr výstupu.
import {
  dist,
  formatLength,
  STAIR_LINE_AT,
  trackerPoint,
  type Model,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import { stairDefaults, stairPresetParams } from '../../session/stair-defaults.ts';
import type { Session } from '../../session/session.ts';
import { LENGTH_ANGLE } from '../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { newElementTempViews } from '../element-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { StairDrawing } from './stair-draw.ts';
import { snapLabel } from './wall-chain.ts';

const deg = (a: Vec2, b: Vec2) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

export class StairTool implements Tool {
  readonly id = 'stair';
  private origin: Vec2 | null = null;
  private end: Vec2 | null = null;
  private snapRes: SnapResult | null = null;
  private last: PointerInfo | null = null;
  private readonly draw: StairDrawing;

  constructor(private readonly s: Session) {
    this.draw = new StairDrawing(s);
  }

  private get preset() {
    return stairDefaults(this.s).method === 'preset';
  }

  private get started() {
    return this.preset ? !!this.origin : !!this.draw.first;
  }

  hint(): string {
    if (this.preset)
      return this.origin
        ? 'Klikni směr výstupu prvního ramene (Shift pravé úhly). Esc zruší.'
        : 'Klikni nástup schodiště (střed první podstupnice). Tvar, otočení a šířku nastav v info boxu.';
    return this.draw.first
      ? 'Klikni konec ramene (chytá se na celé stupně, líc stěny, hranu desky a otvoru); podesta za ním vznikne sama podle dalšího kliku. Hotovo samo, až jsou všechny stupně (Enter / dvojklik dřív, Backspace ubere rameno, Mezerník poloha čáry, Esc zruší).'
      : 'Klikni nástup schodiště – začátek čáry (Mezerník: čára na levém okraji / v ose / na pravém okraji).';
  }

  move(p: PointerInfo) {
    this.last = p;
    const from = this.preset ? this.origin : this.draw.lastPoint();
    this.snapRes = this.s.snap(p.world, { from, orthoOnly: p.shift, alt: p.alt });
    let e = this.snapRes.point;
    if (from && this.preset) e = trackerPoint(from, e, null, { length: '', angle: this.s.typed.ang }).point;
    this.end = e;
    if (!this.preset) this.draw.update(e, this.typedLength());
  }

  private typedLength(): number | null {
    const v = Number(this.s.typed.len.replace(',', '.'));
    return this.s.typed.len && v > 0 ? v : null;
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
    clearTyped(this.s.typed);
    if (this.preset) {
      if (!this.origin) return void (this.origin = e);
      if (dist(this.origin, e) < 10) return;
      this.run('stair.createPreset', stairPresetParams(this.s, this.origin, deg(this.origin, e)));
      return;
    }
    if (this.draw.flights.length && !this.draw.cur) {
      const depth = formatLength(this.draw.settings().landingDepth);
      return this.s.toast(
        `Tady další rameno nezačne: za koncem ramene je podesta hloubky ${depth} mm. Klikni až za ni, nebo do strany. Enter schodiště dokončí, Backspace ubere rameno.`,
      );
    }
    // Archicad: když jsou nakreslené všechny stupně, schodiště je hotové.
    if (this.draw.place(e)) this.finish(false);
  }

  private run(name: string, params: unknown) {
    const r = this.s.run(name, params);
    if (r.ok) {
      this.origin = null;
      this.draw.reset();
    }
  }

  /** Vytvoří schodiště z nakreslených ramen (`withCur` = i rozpracované ke kurzoru). */
  private finish(withCur: boolean) {
    const cmd = this.draw.command(withCur);
    if (cmd) this.run(cmd.name, cmd.params);
  }

  private previewModel(): Model | null {
    if (this.preset) {
      if (!this.origin || !this.end || dist(this.origin, this.end) < 10) return null;
      const p = stairPresetParams(this.s, this.origin, deg(this.origin, this.end));
      return this.s.editor.preview('stair.createPreset', p);
    }
    const cmd = this.draw.command();
    // Stejné parametry nad stejným modelem editor znovu nepočítá (revize 51-1).
    return cmd ? this.s.editor.preview(cmd.name, cmd.params) : null;
  }

  up() {}

  dblclick() {
    if (!this.preset && this.draw.flights.length) this.finish(false);
  }

  /** Mezerník: poloha čáry vlevo → v ose → vpravo (jako strana stěny při kreslení). */
  private cycleLine() {
    const d = stairDefaults(this.s);
    const i = STAIR_LINE_AT.indexOf(d.lineAt);
    d.lineAt = STAIR_LINE_AT[(i + 1) % STAIR_LINE_AT.length] ?? 'center';
    if (this.last) this.move(this.last);
    this.s.changed();
  }

  typedFields = () => (this.started ? LENGTH_ANGLE : null);

  key(k: KeyInfo): boolean {
    if (k.key === ' ' && !this.preset) {
      this.cycleLine();
      return true;
    }
    if (k.key === 'Enter' && this.started) {
      // Zadané číslo Enter potvrdí jako konec ramene; jinak Enter vytvoří schodiště z toho, co je.
      if (this.preset || this.typedLength() !== null) this.place();
      else this.finish(!!this.draw.cur);
      return true;
    }
    // Předvolba píše jen úhel (délku dává typ a tvar).
    if (this.preset) this.s.typed.field = 'ang';
    if (k.key === 'Backspace' && this.started && this.s.typed[this.s.typed.field] === '') {
      if (this.preset) this.origin = null;
      else this.draw.undo();
      if (this.last) this.move(this.last);
      return true;
    }
    if (this.started && editTyped(this.s.typed, k.key, !this.preset)) {
      if (this.last) this.move(this.last);
      return true;
    }
    return false;
  }

  drawing = () => this.started;

  escape(): boolean {
    if (!this.started) return false;
    this.origin = null;
    this.draw.reset();
    clearTyped(this.s.typed);
    return true;
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const label = this.draw.stop ?? (r?.snap ? snapLabel(r) : null);
    const snap = label && this.end ? { point: this.end, label } : null;
    const lines = this.preset
      ? this.origin && this.end
        ? [[this.origin, this.end] as [Vec2, Vec2]]
        : []
      : this.draw.line();
    const markers = this.preset
      ? this.origin
        ? [this.origin]
        : []
      : this.draw.first
        ? [this.draw.first]
        : [];
    const previewModel = this.previewModel();
    return {
      snap,
      guides: r?.guides ?? [],
      lines,
      markers,
      pending: this.preset ? [] : this.draw.pending(),
      previewModel,
      tempDims: newElementTempViews(this.s, previewModel),
    };
  }

  tracker(): TrackerField[] | null {
    if (!this.preset) return this.draw.tracker(this.s.typed.len);
    if (!this.origin || !this.end) return null;
    const ang = String(Math.round(deg(this.origin, this.end) * 10) / 10).replace('.', ',');
    const typed = this.s.typed.ang;
    return [{ label: 'Úhel', value: typed ? `${typed}▏` : `${ang}°`, active: true }];
  }
}
