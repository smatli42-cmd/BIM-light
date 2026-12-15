// Motor úprav 2D kresby (ED1, návrh Editor 2D -2, 4.2): stejný na každé ploše s kresbou (půdorys, řez, výkres,
// razítko; hostitel dodá přichycení, položku pod kurzorem a výběr). Kroky úpravy popisuje EditOp; motor
// sbírá kliky (položka / bod), čísla do trackeru (Tab přepíná pole), volby písmenem, Enter potvrdí a Esc
// ruší krok. Náhled i provedení dělá příkaz jádra (stejný jako u AI, základ 6); každé provedení = krok Zpět.
import { parseNumber, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { clearTyped, editTyped } from '../../../session/ui-state.ts';
import type { KeyInfo, ToolId, TrackerField } from '../../types.ts';
import { EDIT_OPS } from './ops.ts';
import type { EditCmd, EditInput, EditOp, OpView } from './op-types.ts';

/** Plocha, na které se upravuje (půdorys, okno řezu, papír výkresu a razítka). */
export interface EditHost {
  readonly s: Session;
  px(n: number): number;
  /** Přichycení bodu (od předchozího bodu, Shift = 0 / 90°, Alt vypne). */
  snap(raw: Vec2, from: Vec2 | null, shift: boolean, alt: boolean): { point: Vec2; label: string | null };
  /** Položka kresby této plochy pod kurzorem. */
  pick(p: Vec2): Id | null;
  /** Všechna kresba této plochy. */
  owned(): Id[];
  /** Vybraná kresba této plochy. */
  selected(): Id[];
}

/** Zapamatované hodnoty polí po úpravách (AutoCAD si pamatuje poloměr, vzdálenost…; Rozhodl Code 6). */
const MEMORY = new Map<ToolId, (number | null)[]>();

export class DraftEditEngine {
  readonly op: EditOp;
  inputs: EditInput[] = [];
  readonly opt = new Set<string>();
  cur: Vec2 | null = null;
  hover: Id | null = null;
  snapLabel: string | null = null;
  /** Výběr potvrzený (úpravy, které chtějí výběr předem). */
  private selDone: boolean;
  private last: { p: Vec2; shift: boolean; alt: boolean } | null = null;
  private cache: { key: string; model: Model | null } | null = null;

  constructor(
    private readonly host: EditHost,
    readonly kind: ToolId,
  ) {
    this.op = EDIT_OPS[kind] ?? EDIT_OPS.draftMeasure;
    this.selDone = host.selected().length > 0;
    if (!MEMORY.has(kind)) MEMORY.set(kind, [...(this.op.defaults ?? [])]);
  }

  private get s(): Session {
    return this.host.s;
  }

  /** Probíhá výběr (úprava chce výběr a ještě není potvrzený)? */
  get selecting(): boolean {
    return this.op.selection === 'toggle' || (this.op.selection === 'before' && !this.selDone);
  }

  private typedText(i: number): string {
    return i === 0 ? this.s.typed.len : this.s.typed.ang;
  }

  view(): OpView {
    return {
      inputs: this.inputs,
      opt: this.opt,
      sel: this.host.selected(),
      owned: () => this.host.owned(),
      num: (i) => {
        const t = this.typedText(i);
        const v = parseNumber(t);
        return t !== '' && Number.isFinite(v) ? v : (MEMORY.get(this.kind)?.[i] ?? null);
      },
      typed: (i) => this.typedText(i) !== '' && Number.isFinite(parseNumber(this.typedText(i))),
    };
  }

  private get step() {
    if (this.selecting) return null;
    return this.op.steps(this.view())[this.inputs.length] ?? null;
  }

  private get isLast(): boolean {
    return this.inputs.length === this.op.steps(this.view()).length - 1;
  }

  move(p: Vec2, shift: boolean, alt: boolean) {
    this.last = { p, shift, alt };
    this.hover = this.host.pick(p);
    if (this.step?.kind === 'point') {
      const r = this.host.snap(p, this.inputs.at(-1)?.point ?? null, shift, alt);
      this.cur = r.point;
      this.snapLabel = r.label;
    } else {
      this.cur = p;
      this.snapLabel = null;
    }
  }

  private get next(): EditInput | null {
    return this.cur ? { point: this.cur, id: this.hover } : null;
  }

  /** Příkaz, který by provedl klik teď (náhled). */
  pending(): EditCmd | null {
    const n = this.next;
    if (!n || this.selecting || !this.step) return null;
    if (this.step.kind === 'pick' && !n.id) return null;
    return this.isLast ? this.op.command(this.view(), n) : null;
  }

  /** Model po úpravě (náhled z jádra, jen když se příkaz změní). */
  preview(): Model | null {
    const c = this.pending();
    if (!c) return null;
    const key = JSON.stringify(c);
    if (this.cache?.key !== key || !this.cache.model) {
      this.cache = { key, model: this.s.editor.preview(c.name, c.params) };
    }
    return this.cache.model;
  }

  down(p: Vec2, button: number, shift: boolean, alt: boolean): void {
    if (button === 2) return void (this.escape() || this.s.setTool('select'));
    if (button !== 0) return;
    this.move(p, shift, alt);
    this.click();
  }

  private click() {
    const n = this.next;
    if (!n) return;
    if (this.selecting) return this.toggle(n.id);
    const step = this.step;
    if (!step || (step.kind === 'pick' && !n.id)) return;
    // Napsané číslo (poloměr, vzdálenost) platí pro celou úpravu – jako v AutoCADu se píše před kliky.
    if (!this.isLast) return void this.inputs.push(n);
    const c = this.op.command(this.view(), n);
    if (c) this.exec(c);
  }

  private toggle(id: Id | null) {
    if (!id) return;
    this.s.selection.toggle('draftIds', id);
    this.s.changed();
  }

  private exec(c: EditCmd) {
    const r = this.s.run(c.name, c.params);
    if (!r.ok) return;
    const mem = MEMORY.get(this.kind) ?? [];
    [0, 1].forEach((i) => {
      if (this.view().typed(i)) mem[i] = this.view().num(i);
    });
    this.inputs = this.inputs.slice(0, this.op.keep ?? 0);
    this.cache = null;
    clearTyped(this.s.typed);
    this.s.changed();
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Enter') return this.enter();
    const opts = this.op.options ?? {};
    const letter = k.key.length === 1 ? k.key.toUpperCase() : '';
    if (!k.ctrl && letter in opts) {
      if (this.opt.has(letter)) this.opt.delete(letter);
      else this.opt.add(letter);
      this.inputs = this.inputs.slice(0, 1);
      if (!this.op.steps(this.view())[this.inputs.length]) this.inputs = [];
      return this.refresh();
    }
    const fields = this.fieldLabels();
    if (fields && editTyped(this.s.typed, k.key, fields.length > 1)) return this.refresh();
    return false;
  }

  private refresh(): boolean {
    if (this.last) this.move(this.last.p, this.last.shift, this.last.alt);
    this.s.changed();
    return true;
  }

  private enter(): boolean {
    if (this.selecting && this.op.selection === 'before') {
      this.selDone = this.host.selected().length > 0;
      if (!this.selDone) this.s.toast('Nejdřív vyber 2D kresbu (klik na čáru, Shift přidá)', 'bad');
      return this.refresh();
    }
    if (this.step && this.isLast && this.pending()) {
      this.click();
      return true;
    }
    const c = this.op.enter?.(this.view());
    if (c) this.exec(c);
    return !!c;
  }

  escape(): boolean {
    if (!this.inputs.length) return false;
    this.inputs = [];
    clearTyped(this.s.typed);
    this.cache = null;
    return true;
  }

  private fieldLabels(): readonly string[] | null {
    return this.selecting ? null : (this.op.fields?.(this.view()) ?? null);
  }

  tracker(): TrackerField[] | null {
    const labels = this.fieldLabels();
    if (!labels) return null;
    const t = this.s.typed;
    return labels.map((label, i) => {
      const typed = this.typedText(i);
      const mem = MEMORY.get(this.kind)?.[i];
      const value = typed !== '' ? `${typed}▏` : mem !== null && mem !== undefined ? String(mem) : '–';
      return { label, value: value.replace('.', ','), active: (i === 0) === (t.field === 'len') };
    });
  }

  hint(): string {
    const v = this.view();
    const opts = Object.entries(this.op.options ?? {})
      .map(([k, name]) => `${k} = ${name}${this.opt.has(k) ? ' (zapnuto)' : ''}`)
      .join(', ');
    const tail = opts ? ` [${opts}]` : '';
    if (this.op.idleHint) return this.op.idleHint(v) + tail;
    if (this.selecting) return `Vyber 2D kresbu klikem (vybráno ${v.sel.length}), Enter pokračuje${tail}`;
    const base = this.step?.hint ?? '';
    const q = this.next && this.op.query?.(v, this.next);
    return (q ? `${base} – ${measureText(this.s, q)}` : base) + tail;
  }
}

/** Výsledek dotazu Měřit jako věta. */
function measureText(s: Session, q: EditCmd): string {
  const r = s.editor.query(q.name, q.params);
  if (!r.ok) return '';
  const d = r.data as {
    distance?: number;
    angleDeg?: number;
    area?: number | null;
    perimeter?: number;
    length?: number;
  };
  const num = (v: number) => String(v).replace('.', ',');
  const parts: string[] = [];
  if (d.distance !== undefined) parts.push(`vzdálenost ${num(d.distance)} mm, úhel ${num(d.angleDeg ?? 0)}°`);
  if (d.length !== undefined) parts.push(`délka ${num(d.length)} mm`);
  if (d.area) parts.push(`plocha ${num(Math.round(d.area / 1e4) / 100)} m²`);
  if (d.perimeter !== undefined) parts.push(`obvod ${num(d.perimeter)} mm`);
  return parts.join(', ');
}
