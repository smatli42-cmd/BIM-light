// Zátěžová zkouška: vzory volání. Sbírají se za běhu z ukázek (recepty jsou posloupnosti příkazů), id se
// zapíšou jako „část modelu“, takže vzor jde použít na jiném domě s jiným prvkem téhož druhu.
import type { ExecuteResult } from '../../commands/editor.ts';
import { Editor } from '../../commands/editor.ts';
import type { Model } from '../../model/types.ts';
import { pick, type Rng } from '../../standards/fuzz.ts';
import { idFrom, partOf } from './ids.ts';

/** Zástupné id ve vzoru. */
interface IdSlot {
  readonly $id: string;
}
const isSlot = (v: unknown): v is IdSlot => typeof v === 'object' && v !== null && '$id' in v;

export type Corpus = ReadonlyMap<string, readonly unknown[]>;

function toTemplate(m: Model, v: unknown): unknown {
  if (typeof v === 'string') {
    const part = v.length === 22 ? partOf(m, v) : null;
    return part ? { $id: part } : v;
  }
  if (Array.isArray(v)) return v.map((x) => toTemplate(m, x));
  if (v && typeof v === 'object')
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toTemplate(m, x)]));
  return v;
}

/** Nejvýš tolik vzorů na příkaz (další se už jen málo liší). */
const PER_COMMAND = 24;

/** Spustí `build` a zapíše všechna přijatá volání příkazů jako vzory. */
export function recordCorpus(into: Map<string, unknown[]>, build: () => void): void {
  // Obalí se metoda třídy: recepty ukázek si editor zakládají samy.
  const original = Editor.prototype.execute;
  Editor.prototype.execute = function (this: Editor, name: string, input: unknown): ExecuteResult {
    const before = this.model;
    const res = original.call(this, name, input);
    if (res.ok) {
      const list = into.get(name) ?? [];
      into.set(name, list);
      if (list.length < PER_COMMAND) list.push(toTemplate(before, input));
    }
    return res;
  };
  try {
    build();
  } finally {
    Editor.prototype.execute = original;
  }
}

const NUDGES = [1, -1, 10, 125, -250, 600, 1000];

/** Číslo většinou nechá, občas posune nebo otočí znaménko. */
function nudge(n: number, r: Rng): number {
  const roll = r();
  if (roll < 0.75) return n;
  if (roll < 0.95) return n + pick(r, NUDGES);
  return roll < 0.98 ? -n : n * 2;
}

/** Parametry ze vzoru: id ze současného modelu, čísla a vynechané volby občas jinak. */
export function fromTemplate(m: Model, t: unknown, r: Rng, wild: boolean): unknown {
  if (isSlot(t)) return idFrom(m, t.$id, r) ?? 'neexistuje';
  if (typeof t === 'number') return wild ? nudge(t, r) : t;
  if (Array.isArray(t)) return t.map((x) => fromTemplate(m, x, r, wild));
  if (t && typeof t === 'object')
    return Object.fromEntries(Object.entries(t).map(([k, x]) => [k, fromTemplate(m, x, r, wild)]));
  return t;
}
