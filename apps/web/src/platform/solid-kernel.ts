// Knihovna pro odečítání těles (manifold-3d, WebAssembly) v prohlížeči: stáhne se, až když ji první šablona s dílem
// „odečíst“ potřebuje. Do té doby – nebo když se načíst nepodaří – jsou díly bez výřezů (základ 35).
import { manifoldKernel, onSolidKernelWanted, setSolidKernel } from '@bim-light/core';
import wasmUrl from 'manifold-3d/manifold.wasm?url';

let started = false;

/** Načte knihovnu hned (export do PDF počítá na jeden průchod). */
export async function loadSolidKernel() {
  const { default: Module } = await import('manifold-3d');
  const m = await Module({ locateFile: () => wasmUrl });
  m.setup();
  setSolidKernel(manifoldKernel(m));
}

/** Připraví líné načtení; `ready` = tvary se mají spočítat znovu, `failed` = odečítání v tomto spuštění nebude,
 *  `loading` = načítání začalo. */
export function watchSolidKernel(ready: () => void, failed: () => void, loading = () => {}): void {
  onSolidKernelWanted(() => {
    if (started) return;
    started = true;
    loading();
    loadSolidKernel().then(ready, (e: unknown) => {
      console.error('[odečítání těles]', e);
      failed();
    });
  });
}
