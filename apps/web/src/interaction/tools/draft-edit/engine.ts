// Motor úprav 2D kresby (ED1, návrh Editor 2D -2, 4.2) pro každou plochu s kresbou; pořadí podle standardu
// ručního kreslení 2.13: výběr klikem / oknem → živý náhled podle kurzoru → klik, nebo číslo a Enter.
// Náhled i provedení dělá příkaz jádra (jako AI, základ 6); každé provedení = jeden krok Zpět.
import { liveDimShape, parseNumber, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { refuseFields } from '../../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../../session/ui-state.ts';
import type { KeyInfo, ToolId, TrackerField } from '../../types.ts';
import { editHint, editTracker } from './engine-text.ts';
import { EDIT_OPS } from './ops.ts';
import type { EditCmd, EditInput, EditOp, OpView } from './op-types.ts';
import { SelectPhase } from './select-phase.ts';
import { newDraftParams } from './new-params.ts';
import { MEMORY, type EditHost } from './engine-host.ts';

export { MEMORY, type EditHost } from './engine-host.ts';

export class DraftEditEngine {
  readonly op: EditOp;
  inputs: EditInput[] = [];
  readonly opt = new Set<string>();
  readonly pick: SelectPhase;
  cur: Vec2 | null = null;
  hover: Id | null = null;
  snapLabel: string | null = null;
  /** Výběr potvrzený (úpravy, které chtějí výběr předem). */
  private selDone: boolean;
  private last: { p: Vec2; shift: boolean; alt: boolean } | null = null;
  /** Body, které po provedení zůstaly pro další kus (op.keep): Zpět pak vrací hotovou úpravu, ne je. */
  private kept = 0;
  private cache: { key: string; model: Model | null } | null = null;

  constructor(
    private readonly host: EditHost,
    readonly kind: ToolId,
  ) {
    this.op = EDIT_OPS[kind] ?? EDIT_OPS.draftMeasure;
    this.pick = new SelectPhase(host);
    this.selDone = host.selected().length > 0;
    if (!MEMORY.has(kind)) MEMORY.set(kind, [...(this.op.defaults ?? [])]);
  }

  get s(): Session {
    return this.host.s;
  }

  /** Probíhá výběr (úprava chce výběr a ještě není potvrzený)? */
  get selecting(): boolean {
    return this.op.selection === 'toggle' || (this.op.selection === 'before' && !this.selDone);
  }

  typedText(i: number): string {
    return i === 0 ? this.s.typed.len : this.s.typed.ang;
  }

  view(): OpView {
    const remember = this.op.remember;
    return {
      inputs: this.inputs,
      opt: this.opt,
      shift: this.last?.shift ?? false,
      sel: this.host.selected(),
      owned: () => this.host.owned(),
      draft: (id) => {
        // Kóta 2D s živými body (navázaná kóta měří, co je vidět – Hodnota kóty nabídne totéž číslo).
        const d = id ? this.s.model.drafts[id] : undefined;
        return d?.shape.kind === 'dim' ? { ...d, shape: liveDimShape(this.s.model, d) } : d;
      },
      num: (i) => {
        const t = this.typedText(i);
        const v = parseNumber(t);
        if (t !== '' && Number.isFinite(v)) return v;
        return remember ? (MEMORY.get(this.kind)?.[i] ?? null) : null;
      },
      typed: (i) => this.typedText(i) !== '' && Number.isFinite(parseNumber(this.typedText(i))),
      create: (hatch) => newDraftParams(this.s, this.host.owner(), hatch),
    };
  }

  get step() {
    if (this.selecting) return null;
    return this.op.steps(this.view())[this.inputs.length] ?? null;
  }

  private get isLast(): boolean {
    return this.inputs.length === this.op.steps(this.view()).length - 1;
  }

  move(p: Vec2, shift: boolean, alt: boolean) {
    this.last = { p, shift, alt };
    this.hover = this.host.pick(p);
    if (this.step?.kind === 'point' && !this.step.free) {
      const r = this.host.snap(p, this.lastPoint(), shift, alt);
      this.cur = r.point;
      this.snapLabel = r.label;
    } else {
      this.cur = p;
      this.snapLabel = null;
    }
  }

  /** Poslední bod zadaný bodovým krokem (od něj vede gumová čára a přichycení). */
  lastPoint(): Vec2 | null {
    const i = this.inputs.at(-1);
    // Bodový krok s položkou (kóta, standard 2.20) je pořád bod; klik na položku (pick) bod nedává.
    const st = this.op.steps(this.view())[this.inputs.length - 1];
    return i && (!i.id || st?.kind === 'point') ? i.point : null;
  }

  get next(): EditInput | null {
    if (!this.cur) return null;
    const s = this.step;
    return { point: this.cur, id: s?.kind === 'point' && !s.withId ? null : this.hover };
  }

  /** Položky zvýrazněné na ploše: pod kurzorem, už vybrané kliky a výběr úpravy. */
  marked(): Id[] {
    const ids = new Set<Id>(this.inputs.flatMap((i) => (i.id ? [i.id] : [])));
    for (const id of this.host.selected()) ids.add(id);
    if (this.hover && (this.selecting || this.step?.kind === 'pick' || this.step?.withId))
      ids.add(this.hover);
    return [...ids];
  }

  /** Příkaz, který by provedl klik teď (náhled). */
  pending(): EditCmd | null {
    const n = this.next;
    if (!n || this.selecting || !this.step) return null;
    if (this.step.kind === 'pick' && !n.id) return null;
    return this.isLast || this.endsWith(n) ? this.op.command(this.view(), n) : null;
  }

  /** Náhled mezikroku (op.peek); příkaz se neprovede, ani když se ukáže. */
  private peek(): EditCmd | null {
    const n = this.next;
    return n && this.step && this.inputs.length ? (this.op.peek?.(this.view(), n) ?? null) : null;
  }

  /** Dokončí klik `n` úpravu dřív (kroky po něm dojdou – kóta jedné čáry klikem mimo, standard 2.20)? */
  private endsWith(n: EditInput): boolean {
    this.inputs.push(n);
    const end = !this.step;
    this.inputs.pop();
    return end;
  }

  /** Model po úpravě (náhled z jádra, jen když se příkaz změní). */
  preview(): Model | null {
    const c = this.pending() ?? this.peek();
    if (!c) return null;
    const key = JSON.stringify(c);
    if (this.cache?.key !== key || !this.cache.model) {
      this.cache = { key, model: this.s.editor.preview(c.name, c.params) };
    }
    return this.cache.model;
  }

  down(p: Vec2, button: number, shift: boolean, alt: boolean): void {
    if (button === 2) return void (this.finishSelection() || this.escape() || this.s.setTool('select'));
    if (button !== 0) return;
    this.move(p, shift, alt);
    this.click();
  }

  /** Puštění tlačítka zavře tažené okno výběru (standard 2.7a). */
  up(): void {
    const w = this.pick.win;
    const c = this.cur;
    if (!this.selecting || !w || !c || Math.hypot(c.x - w.x, c.y - w.y) < this.host.px(4)) return;
    this.pick.click(c, null);
  }

  private click() {
    const n = this.next;
    if (!n) return;
    if (this.selecting) return this.pick.click(n.point, this.hover);
    const step = this.step;
    if (!step || (step.kind === 'pick' && !n.id) || this.refused()) return;
    if (!this.isLast) {
      // Dvojí klik na stejné místo není další bod (elipsa s nulovou poloosou, úhel bez směru).
      const from = step.kind === 'point' ? this.lastPoint() : null;
      if (from && Math.hypot(n.point.x - from.x, n.point.y - from.y) < 1e-6) return;
      // Napsané číslo platí pro celou úpravu (zkratka předem); další krok je živý náhled.
      this.inputs.push(n);
      if (this.step) return;
      // Kroky došly (rovnoběžky u Zaoblit nemají poloměr) – provede se hned.
      this.inputs.pop();
    }
    const c = this.op.command(this.view(), n);
    if (c) this.exec(c);
  }

  private exec(c: EditCmd) {
    const r = this.s.run(c.name, c.params);
    if (!r.ok) return;
    if (this.op.remember) {
      const mem = MEMORY.get(this.kind) ?? [];
      [0, 1].forEach((i) => {
        if (this.view().typed(i)) mem[i] = this.view().num(i);
      });
    }
    this.inputs = this.inputs.slice(0, this.op.keep ?? 0);
    this.kept = this.inputs.length;
    this.cache = null;
    // Položka pod kurzorem mohla zmizet (Oříznout): další Enter platí pro to, co tam je teď.
    this.hover = this.last && this.host.pick(this.last.p);
    clearTyped(this.s.typed);
    this.s.changed();
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Enter' || (k.key === ' ' && this.selecting)) return this.enter();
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
    if (k.key === 'Backspace' && this.inputs.length && this.s.typed[this.s.typed.field] === '')
      return this.back();
    if (fields && editTyped(this.s.typed, k.key, fields.length > 1)) return this.refresh();
    return false;
  }

  /** Jsou zadané body, které ještě nejsou v projektu? */
  drawing(): boolean {
    return this.inputs.length > this.kept;
  }

  /** Backspace mimo psaní ubere poslední zadaný bod (standard ručního kreslení 2.12). */
  private back(): boolean {
    this.inputs = this.inputs.slice(0, -1);
    this.kept = Math.min(this.kept, this.inputs.length);
    this.cache = null;
    return this.refresh();
  }

  private refresh(): boolean {
    if (this.last) this.move(this.last.p, this.last.shift, this.last.alt);
    this.s.changed();
    return true;
  }

  /** Konec výběru (Enter, mezerník, pravé tlačítko); false = úprava výběr nečeká. */
  private finishSelection(): boolean {
    if (!this.selecting || this.op.selection !== 'before') return false;
    this.pick.escape();
    this.selDone = this.host.selected().length > 0;
    if (!this.selDone) this.s.toast('Nejdřív vyber 2D kresbu (klik na čáru nebo oknem)', 'bad');
    return this.refresh();
  }

  /** Napsané číslo nejde použít (51-2a): řekne proč, úprava se neprovede podle myši. */
  private refused(): boolean {
    const rules = this.op.rules ?? [];
    const fields = this.fieldLabels() ?? [];
    return refuseFields(
      this.s,
      fields.map((name, i) => ({ name, rule: rules[i] ?? 'positive' })),
    );
  }

  private enter(): boolean {
    if (this.finishSelection() || this.refused()) return true;
    if (this.step && this.isLast && this.pending()) {
      this.click();
      return true;
    }
    const c = this.op.enter?.(this.view());
    if (c) this.exec(c);
    return !!c;
  }

  escape(): boolean {
    if (this.pick.escape()) return true;
    if (!this.inputs.length) return false;
    this.inputs = [];
    this.kept = 0;
    clearTyped(this.s.typed);
    this.cache = null;
    return true;
  }

  fieldLabels(): readonly string[] | null {
    return this.selecting ? null : (this.op.fields?.(this.view()) ?? null);
  }

  tracker(): TrackerField[] | null {
    return editTracker(this);
  }

  hint(): string {
    return editHint(this);
  }
}
