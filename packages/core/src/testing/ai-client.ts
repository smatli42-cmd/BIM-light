// Klient „jako AI“ pro testy: zná jen seznam nástrojů (toolDescriptions) a posílá a dostává JSON.
// Nepoužívá žádné funkce jádra mimo registr, takže test ověří, že AI zvládne totéž co uživatel.
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { watchIntegrity } from './integrity-setup.ts';

export interface AiCallError {
  readonly code: string;
  readonly message: string;
}

/** Odpověď nástroje; `notes` = upozornění příkazu (co cestou zaniklo), jen když nějaké je. */
export interface AiRaw {
  ok: boolean;
  result?: unknown;
  notes?: string[];
  error?: AiCallError;
}

/** `start` = hotový model (ukázka), jinak prázdný projekt; nová id se s id ukázky nepotkají. */
export function aiClient(start?: Model) {
  const registry = createCoreRegistry();
  const newId = sequentialIds(start ? 0xc1 : undefined);
  const editor = new Editor(start ?? createEmptyProject(newId, 'Ukázkový dům'), { registry, newId });
  const tools = JSON.parse(JSON.stringify(registry.toolDescriptions())) as {
    name: string;
    readOnly: boolean;
  }[];
  /** Zavolá nástroj; argumenty i výsledek projdou přes text JSON. */
  function raw(name: string, args: unknown): AiRaw {
    const tool = tools.find((t) => t.name === name);
    if (!tool) return { ok: false, error: { code: 'unknown-tool', message: `Nástroj ${name} neexistuje` } };
    const params: unknown = JSON.parse(JSON.stringify(args));
    const r = tool.readOnly ? editor.query(name, params) : editor.execute(name, params);
    const notes = r.ok && 'notes' in r ? r.notes : undefined;
    const out = r.ok
      ? { ok: true, result: 'data' in r ? r.data : r.created, ...(notes && { notes }) }
      : { ok: false, error: r.error };
    return JSON.parse(JSON.stringify(out)) as AiRaw;
  }
  /** Zavolá nástroj a při chybě test shodí s čitelnou zprávou. */
  function call<T = unknown>(name: string, args: unknown = {}): T {
    const r = raw(name, args);
    if (!r.ok) throw new Error(`${name}: ${r.error?.message}`);
    return r.result as T;
  }
  // Po testu se u každého klienta ověří celistvost modelu (revize 43-2).
  watchIntegrity({ raw });
  return { tools, raw, call, model: () => editor.model };
}
