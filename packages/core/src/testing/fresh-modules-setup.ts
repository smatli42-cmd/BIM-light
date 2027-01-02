// Testy běží po souborech v jednom procesu (vitest.config.ts, projekt „sdilene“), kód se tedy čte a překládá jednou.
// Moduly programu se ale pro každý soubor spustí znovu: mezipaměti, počítadla ani vybraný nástroj z jiného souboru
// nezůstanou a výsledek nezávisí na pořadí. Musí být první ze setupFiles, ať ostatní sahají na tytéž moduly jako test.
interface LoadedModule {
  promise: unknown;
  exports: unknown;
  evaluated: boolean;
  readonly importers: Set<string>;
}
interface VitestWorker {
  readonly evaluatedModules: { readonly idToModuleMap: ReadonlyMap<string, LoadedModule> };
}

/** Totéž co `vi.resetModules()`, ale bez tohoto souboru; kdyby se Vitest změnil, testy tady hned spadnou. */
function forgetModules() {
  const worker = (globalThis as unknown as { __vitest_worker__: VitestWorker }).__vitest_worker__;
  for (const [id, node] of worker.evaluatedModules.idToModuleMap) {
    if (!/\/(apps|packages)\/[^/]+\/src\//.test(id) || id.includes('/testing/fresh-modules-setup')) continue;
    node.promise = undefined;
    node.exports = undefined;
    node.evaluated = false;
    node.importers.clear();
  }
}

forgetModules();
