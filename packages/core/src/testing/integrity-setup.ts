// Společná kontrola po každém testu (revize 43-2): každý klient „jako AI“ (scénáře `ai/scenario*.test.ts`)
// musí po testu nechat model bez porušení celistvosti – dotaz `model.integrity`, stejný jako má AI.
// Soubor nenačítá jádro (běží před každým testovacím souborem); klienti se hlásí přes `globalThis`.
import { afterEach, expect } from 'vitest';

interface Checked {
  readonly raw: (name: string, args: unknown) => { ok: boolean; result?: unknown };
}

const KEY = '__bimLightAiClients';
type Holder = { [KEY]?: Checked[] };

/** Zapíše klienta ke kontrole po testu (volá `aiClient`). */
export function watchIntegrity(client: Checked): void {
  const g = globalThis as Holder;
  (g[KEY] ??= []).push(client);
}

afterEach(() => {
  const g = globalThis as Holder;
  const clients = g[KEY] ?? [];
  g[KEY] = [];
  for (const c of clients) {
    const r = c.raw('model.integrity', {});
    expect(r.ok, 'dotaz model.integrity po scénáři').toBe(true);
    const issues = (r.result as { issues: { message: string }[] }).issues.map((i) => i.message);
    expect(issues, 'revize 43-2: scénář nechal model s porušenou celistvostí').toEqual([]);
  }
});
