// Historie editoru: zásobníky Zpět / Znovu (základ 6). Každý krok drží model před příkazem a po něm;
// model je neměnný, takže krok zpět je jen výměna objektu modelu. Vyčleněno z editor.ts (základ 33).
import type { Model } from '../model/types.ts';

export interface HistoryEntry {
  readonly label: string;
  readonly before: Model;
  readonly after: Model;
}

/** Uložené zásobníky historie (cvičná lekce: po skončení se vrátí původní stav). */
export interface HistoryState {
  readonly undo: readonly HistoryEntry[];
  readonly redo: readonly HistoryEntry[];
}

export class History {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];

  constructor(private readonly limit: number) {}

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Názvy kroků pro Undo (nejnovější poslední). */
  get labels(): string[] {
    return this.undoStack.map((h) => h.label);
  }

  /** Zapíše nový krok; nejstarší nad limit se zahodí, Znovu se smaže. */
  commit(label: string, before: Model, after: Model) {
    this.undoStack.push({ label, before, after });
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }

  /** Sloučí kroky od indexu `from` do jednoho, který končí modelem `current`. */
  squash(from: number, label: string, current: Model): boolean {
    const steps = this.undoStack.splice(from);
    const first = steps[0];
    if (!first) return false;
    this.undoStack.push({ label, before: first.before, after: current });
    return true;
  }

  /** Zahodí kroky od indexu `from`; vrací model před prvním z nich (null = nebylo co zahodit). */
  rollback(from: number): Model | null {
    return this.undoStack.splice(from)[0]?.before ?? null;
  }

  /** Krok zpět: vrací model, který má platit (null = není co vracet). */
  undo(): Model | null {
    const entry = this.undoStack.pop();
    if (!entry) return null;
    this.redoStack.push(entry);
    return entry.before;
  }

  redo(): Model | null {
    const entry = this.redoStack.pop();
    if (!entry) return null;
    this.undoStack.push(entry);
    return entry.after;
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
