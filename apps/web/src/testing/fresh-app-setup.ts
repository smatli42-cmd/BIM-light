// Testy sdílejí jedno načtení jádra (vitest.config.ts, projekt „sdilene“). Rozhraní má ale desítky zapamatovaných
// stavů v modulech (vybraný nástroj, otevřené sezení, změřené písmo), proto se moduly z apps/ načtou pro každý soubor
// znovu: výsledek nezávisí na tom, který test běžel před ním. Jádro drží jen mezipaměti podle modelu a zůstane.
interface LoadedModule {
  promise: unknown;
  exports: unknown;
  evaluated: boolean;
  readonly importers: Set<string>;
}
interface VitestWorker {
  readonly evaluatedModules: { readonly idToModuleMap: ReadonlyMap<string, LoadedModule> };
}

/** Totéž dělá `vi.resetModules()`, jen pro všechny moduly; kdyby se Vitest změnil, tady testy hned spadnou. */
function forgetAppModules() {
  const worker = (globalThis as unknown as { __vitest_worker__: VitestWorker }).__vitest_worker__;
  for (const [id, node] of worker.evaluatedModules.idToModuleMap) {
    if (!/\/apps\/[^/]+\/src\//.test(id) || id.includes('/testing/fresh-app-setup')) continue;
    node.promise = undefined;
    node.exports = undefined;
    node.evaluated = false;
    node.importers.clear();
  }
}

forgetAppModules();
