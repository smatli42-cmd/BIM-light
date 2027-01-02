// Připojení editoru k záznamu kroků. Sezení o záznamu ví jen přes tuto proměnnou: v testech a galerii je prázdná.
import type { EditorWatch } from '@bim-light/core';
import type { Session } from '../session.ts';

type Watcher = (s: Session) => EditorWatch;
let watcher: Watcher | null = null;

export const setStepWatcher = (w: Watcher | null) => void (watcher = w);

/** Pozorovatel editoru sezení; zapisovač smí přijít až po jeho založení. */
export const stepWatch =
  (s: Session): EditorWatch =>
  (kind, name) =>
    watcher?.(s)(kind, name);
