// Přehrání dávky AI do editoru aplikace (etapa K6, Potvrdit): zápisy, které AI udělala na kopii modelu,
// proběhnou znovu stejnými příkazy registru (základ 6) se stejnými id a sloučí se do jednoho kroku Zpět.
// Nad stejným modelem je výsledek přesně to, co uživatel viděl v náhledu. Když jeden příkaz selže (model se
// mezitím změnil) nebo vyhodí výjimku, editor se vrátí do stavu před přehráním – žádná polovičatá dávka.
import type { CommandError } from '../commands/types.ts';
import type { Editor } from '../commands/editor.ts';
import type { AiWrite } from './write-log.ts';

export type ReplayResult =
  | { readonly ok: true; readonly steps: number; readonly created: readonly string[] }
  | { readonly ok: false; readonly index: number; readonly name: string; readonly error: CommandError };

export function replayWrites(editor: Editor, writes: readonly AiWrite[], label: string): ReplayResult {
  const mark = editor.mark();
  const created: string[] = [];
  try {
    for (const [index, w] of writes.entries()) {
      const r = editor.withIds(w.ids, () => editor.execute(w.name, w.params));
      if (!r.ok) {
        editor.rollback(mark);
        return { ok: false, index, name: w.name, error: r.error };
      }
      created.push(...r.created);
    }
  } catch (e) {
    editor.rollback(mark);
    throw e;
  }
  const squashed = writes.length > 0 && editor.squash(mark, label);
  return { ok: true, steps: squashed ? 1 : 0, created };
}
