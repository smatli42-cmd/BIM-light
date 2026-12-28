// Knihovna pro odečítání těles (manifold-3d, WebAssembly) v prohlížeči: stáhne se, až když ji první šablona s dílem
// „odečíst“ potřebuje. Do té doby – nebo když se načíst nepodaří – jsou díly bez výřezů (základ 35).
import { manifoldKernel, onSolidKernelWanted, setSolidKernel } from '@bim-light/core';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { loadFile, loadPart, PartMissing } from './program-part.ts';

let started = false;

/** Načte knihovnu hned (export do PDF počítá na jeden průchod). */
export async function loadSolidKernel() {
  // Obě části se stáhnou tady, aby se nestažení poznalo od chyby knihovny.
  const [{ default: Module }, wasmBinary] = await Promise.all([
    loadPart(() => import('manifold-3d')),
    loadFile(wasmUrl),
  ]);
  const config = { locateFile: () => wasmUrl, wasmBinary };
  const m = await Module(config);
  m.setup();
  setSolidKernel(manifoldKernel(m));
}

/** Připraví líné načtení; `ready` = tvary se mají spočítat znovu, `failed` = odečítání v tomto spuštění nebude
 *  (`missing` = knihovna se nestáhla),
 *  `loading` = načítání začalo. */
export function watchSolidKernel(
  ready: () => void,
  failed: (missing: boolean) => void,
  loading = () => {},
): void {
  onSolidKernelWanted(() => {
    if (started) return;
    started = true;
    loading();
    loadSolidKernel().then(ready, (e: unknown) => {
      console.error('[odečítání těles]', e);
      failed(e instanceof PartMissing);
    });
  });
}
