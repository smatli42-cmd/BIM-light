// Historie editoru: zásobníky Zpět / Znovu (základ 6). Každý krok drží model před příkazem a po něm;
// model je neměnný, takže krok zpět je jen výměna objektu modelu. Vyčleněno z editor.ts (základ 33).
import type { Model } from '../model/types.ts';
import { sameContent } from '../model/unchanged.ts';

export interface HistoryEntry {
  /** Pořadové číslo kroku: roste s každým zápisem a přežije zahození nejstarších kroků (revize 01-2). */
  readonly seq: number;
  readonly label: string;
  /** Příkaz, který krok udělal; sloučený krok ho nemá. */
  readonly command?: string;
  readonly before: Model;
  readonly after: Model;
}

/**
 * Značka místa v historii (vstup do úprav skupiny, otevření dialogu): číslo posledního kroku a model
 * v té chvíli. Nahrazuje index do zásobníku, který se posouval při zahození nejstaršího kroku.
 * Zvenku neprůhledná – jen se předává zpět editoru.
 */
export interface HistoryMark {
  readonly seq: number;
  readonly model: Model;
}

/** Uložené zásobníky historie (cvičná lekce: po skončení se vrátí původní stav). */
export interface HistoryState {
  readonly undo: readonly HistoryEntry[];
  readonly redo: readonly HistoryEntry[];
}

export class History {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private seq = 0;

  constructor(private readonly limit: number) {}

  /** Jde Zpět? S hranicí jen ke kroku, který vznikl po značce. */
  canUndo(floor?: HistoryMark | null): boolean {
    return after(this.undoStack.at(-1), floor);
  }

  /** Jde Znovu? S hranicí jen krok, který vznikl po značce (ne krok vrácený před ní). */
  canRedo(floor?: HistoryMark | null): boolean {
    return after(this.redoStack.at(-1), floor);
  }

  /** Názvy kroků pro Undo (nejnovější poslední). */
  get labels(): string[] {
    return this.undoStack.map((h) => h.label);
  }

  /** Příkaz posledního kroku (undefined = žádný krok, nebo sloučený z víc příkazů). */
  get lastCommand(): string | undefined {
    return this.undoStack.at(-1)?.command;
  }

  mark(model: Model): HistoryMark {
    return { seq: this.seq, model };
  }

  /** Zapíše nový krok; nejstarší nad limit se zahodí, Znovu se smaže. */
  commit(label: string, before: Model, after: Model, command?: string) {
    this.undoStack.push({ seq: ++this.seq, label, before, after, ...(command && { command }) });
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }

  /** Vyjme kroky zapsané po značce (zásobník je seřazený podle čísla kroku). */
  private takeSince(mark: HistoryMark): HistoryEntry[] {
    const i = this.undoStack.findIndex((h) => h.seq > mark.seq);
    return i < 0 ? [] : this.undoStack.splice(i);
  }

  /**
   * Sloučí kroky zapsané po značce do jednoho, který vede od modelu značky k modelu `current`.
   * Znovu se maže: vrácené kroky úprav by po sloučení vedly do stavu mimo historii.
   */
  squash(mark: HistoryMark, label: string, current: Model): boolean {
    const steps = this.takeSince(mark);
    this.redoStack = [];
    if (!steps.length) return false;
    this.undoStack.push({ seq: ++this.seq, label, before: mark.model, after: current });
    return true;
  }

  /** Zahodí kroky zapsané po značce i celé Znovu (revize 01-1); platit má model značky. */
  rollback(mark: HistoryMark): Model {
    this.takeSince(mark);
    this.redoStack = [];
    return mark.model;
  }

  /** Krok zpět: vrací model, který má platit (null = není co vracet nebo brání hranice). */
  undo(floor?: HistoryMark | null): Model | null {
    if (!this.canUndo(floor)) return null;
    const entry = this.undoStack.pop() as HistoryEntry;
    this.redoStack.push(entry);
    return entry.before;
  }

  redo(floor?: HistoryMark | null): Model | null {
    if (!this.canRedo(floor)) return null;
    const entry = this.redoStack.pop() as HistoryEntry;
    this.undoStack.push(entry);
    return entry.after;
  }

  /**
   * Přepíše modely všech kroků: změna, která kroky Zpět nedělá (přepnutí sady), v nich bude, jako by tu byla
   * vždycky, a Zpět ji nevrátí. Sousední kroky sdílejí model, proto se každý přepíše jen jednou.
   * Krok, který tím přestal cokoli měnit (dřívější změna téže sady), se zahodí – Zpět by navenek nic neudělalo.
   */
  rewrite(change: (m: Model) => Model) {
    const done = new Map<Model, Model>();
    const next = (m: Model): Model => {
      const was = done.get(m);
      if (was) return was;
      const now = change(m);
      done.set(m, now);
      return now;
    };
    const all = (h: HistoryEntry): HistoryEntry => ({ ...h, before: next(h.before), after: next(h.after) });
    const real = (h: HistoryEntry): boolean => !sameContent(h.before, h.after);
    this.undoStack = this.undoStack.map(all).filter(real);
    this.redoStack = this.redoStack.map(all).filter(real);
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
  }

  save(): HistoryState {
    return { undo: [...this.undoStack], redo: [...this.redoStack] };
  }

  restore(state: HistoryState) {
    this.undoStack = [...state.undo];
    this.redoStack = [...state.redo];
  }
}

const after = (top: HistoryEntry | undefined, floor?: HistoryMark | null): boolean =>
  !!top && (!floor || top.seq > floor.seq);
