// Co si panel s obrázkem pamatuje (maketa panelu trámů, pravidla 4 a 7): otevřené sekce a zvolená záložka
// náhledu. Platí pro celý program a přežije obnovení stránky (platform/stored.ts, základ 35a).
import { plainObject, readStored, writeStored, type StoredSpec } from '../../platform/stored.ts';

export interface PanelMemory {
  readonly open: readonly string[];
  readonly tab: string;
}

const spec = (key: string, fallback: PanelMemory): StoredSpec<PanelMemory> => ({
  key: `bim-light.panel.${key}`,
  version: 1,
  fallback: () => fallback,
  parse: (data) => {
    const o = plainObject(data);
    const open = o?.['open'];
    if (!o || !Array.isArray(open) || typeof o['tab'] !== 'string') return undefined;
    return { open: open.filter((x): x is string => typeof x === 'string'), tab: o['tab'] };
  },
});

export interface PanelStore {
  readonly get: () => PanelMemory;
  readonly toggle: (section: string) => void;
  /** Otevře jen tuto sekci (null = žádnou). */
  readonly only: (section: string | null) => void;
  readonly setTab: (tab: string) => void;
}

/** Paměť jednoho panelu; `key` = jméno v úložišti. */
export function panelStore(key: string, fallback: PanelMemory): PanelStore {
  const s = spec(key, fallback);
  let now: PanelMemory | null = null;
  const get = () => (now ??= readStored(s));
  const set = (m: PanelMemory) => {
    now = m;
    writeStored(s, m);
  };
  return {
    get,
    toggle: (id) => {
      const { open, tab } = get();
      set({ tab, open: open.includes(id) ? open.filter((x) => x !== id) : [...open, id] });
    },
    only: (id) => set({ tab: get().tab, open: id === null ? [] : [id] }),
    setTab: (tab) => set({ ...get(), tab }),
  };
}
