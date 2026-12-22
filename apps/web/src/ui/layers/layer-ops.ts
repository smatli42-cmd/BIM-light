// Co udělá myš a klávesnice v panelu Vrstvy (docs/maketa-panel-hladin.md, část 4): řádky a ikona → jedna změna
// stavů (pravidla počítá jádro, view/layer-panel.ts) → jeden příkaz *.setLayerStates cíle panelu, tedy jeden
// krok Zpět a totéž, co pošle AI. Bez DOM.
import {
  hasLayerLock,
  isSoloLayer,
  layersToLock,
  layersToMode,
  lockableLayers,
  modeOf,
  restoreLayers,
  soloLayer,
  unifyLayer,
  type DisplaySettings,
  type Id,
  type LayerMode,
  type LayerReader,
  type LayerState,
  type LayerStatesPatch,
} from '@bim-light/core';
import { MODE_LABEL } from './texts.ts';
import { layersWord, rowRange, type TreeRow } from './tree-rows.ts';

/** Okno nebo kombinace, které panel řídí. */
export interface PanelTarget {
  state(layerId: Id): LayerState;
  set(layerId: Id, patch: { visible?: boolean; locked?: boolean; mode?: LayerMode }): void;
  setMany(states: LayerStatesPatch): void;
  /** Vrstvy s místní úpravou pohledu (modrá tečka); prázdné v režimu úpravy kombinace. */
  local: ReadonlySet<Id>;
  counts: ReadonlyMap<Id, number> | null;
  /** Id pohledu nebo kombinace (paměť „jen tato“ patří jednomu). */
  readonly key: Id;
  /** Stav podle stylu / kombinace bez místní úpravy; při úpravě samotné kombinace chybí. */
  base?(layerId: Id): LayerState;
}

/** Sloupec ikon: stav, nebo zámek. */
export type Column = LayerMode | 'lock';

/** Zapamatované stavy před „jen tato“ (jen v rozhraní, do první jiné změny). */
interface Solo {
  readonly id: Id;
  readonly saved: ReadonlyMap<Id, LayerMode>;
}
/** Každý pohled a úroveň stromu má svou paměť. */
const solos = new Map<string, Solo>();
/** Naposledy kliknutý řádek (začátek rozsahu Shift + klik). */
let last: Id | null = null;

export interface OpsInput {
  readonly d: DisplaySettings;
  readonly t: PanelTarget;
  readonly rows: readonly TreeRow[];
  /** Všechny vrstvy panelu i se sbalenými (řádek Všechny vrstvy). */
  readonly all: readonly Id[];
  readonly readOnly: boolean;
}

export type LayerOps = ReturnType<typeof layerOps>;

/** Čtení stavů cíle pro pravidla v jádru. */
export const readerOf = (t: PanelTarget): LayerReader => ({
  own: (id) => t.state(id),
  ...(t.base && { base: (id: Id) => t.base?.(id) ?? t.state(id) }),
});

/** Alt + klik na Normální: jen tato; znovu na téže vrstvě vrátí ostatní. */
function soloStates(r: LayerReader, key: Id, row: TreeRow): LayerStatesPatch {
  const { siblings } = row;
  const id = row.layer.id;
  const place = [key, ...siblings].join();
  const solo = solos.get(place);
  const held = solo && isSoloLayer(r, solo.id, siblings) ? solo : null;
  if (held?.id === id) {
    solos.delete(place);
    return restoreLayers(r, held.saved);
  }
  const saved = held?.saved ?? new Map(siblings.map((s) => [s, modeOf(r.own(s))] as const));
  solos.set(place, { id, saved });
  return soloLayer(r, id, siblings);
}

/** Všechny řádky jdou zamknout a jsou zamčené? */
function allLocked(d: DisplaySettings, r: LayerReader, ids: readonly Id[]): boolean {
  const locks = ids.filter((id) => d.layers[id] && hasLayerLock(d.layers[id]));
  return locks.length > 0 && locks.every((id) => r.own(id).locked);
}

export function layerOps({ d, t, rows, all, readOnly }: OpsInput) {
  const r = readerOf(t);
  const index = (id: Id | null) => rows.findIndex((x) => x.layer.id === id);
  const write = (states: LayerStatesPatch) => {
    if (!readOnly && Object.keys(states).length) t.setMany(states);
  };
  /** Řádky od naposledy kliknutého po tento; bez předchozího kliku jen tento. */
  const upTo = (id: Id) => {
    const from = index(last);
    return from < 0 ? [id] : rowRange(rows, from, index(id));
  };
  const locked = allLocked(d, r, all);
  return {
    readOnly,
    allLocked: locked,
    /** Klik na ikonu stavu (pravidla 1, 3, 5, 7). */
    clickState(row: TreeRow, mode: LayerMode, e: { shiftKey: boolean; altKey: boolean }) {
      const id = row.layer.id;
      if (e.shiftKey) return write(layersToMode(r, upTo(id), mode));
      last = id;
      if (readOnly) return;
      if (e.altKey && mode === 'normal') return write(soloStates(r, t.key, row));
      write(modeOf(r.own(id)) === mode ? unifyLayer(d, r, id) : layersToMode(r, [id], mode));
    },
    clickLock(id: Id, e: { shiftKey: boolean }) {
      const ids = e.shiftKey ? upTo(id) : [id];
      if (!e.shiftKey) last = id;
      write(layersToLock(d, r, ids, !r.own(id).locked));
    },
    /** Klávesy 1, 2, 3 (a řádek Všechny vrstvy). */
    setMode: (ids: readonly Id[], mode: LayerMode) => write(layersToMode(r, ids, mode)),
    /** Pravý klik a mezerník: skrýt / zobrazit podle řádku `lead`. */
    toggle: (ids: readonly Id[], lead: Id) =>
      write(layersToMode(r, ids, modeOf(r.own(lead)) === 'hidden' ? 'normal' : 'hidden')),
    /** Klávesa Z: zámek podle řádku `lead`. */
    toggleLock: (ids: readonly Id[], lead: Id) => write(layersToLock(d, r, ids, !r.own(lead).locked)),
    lockAll: () => write(layersToLock(d, r, all, !locked)),
    /** Modrá tečka: vrstva zpět podle stylu nebo kombinace (pravidlo 9). */
    restore: (id: Id) => write({ [id]: null }),
    /** Tažení přes sloupec: co by se zapsalo a text u kurzoru (pravidlo 4). */
    drag(column: Column, from: number, to: number): { states: LayerStatesPatch; label: string } {
      const ids = rowRange(rows, from, to);
      if (column !== 'lock')
        return {
          states: layersToMode(r, ids, column),
          label: `${MODE_LABEL[column]} · ${layersWord(ids.length)}`,
        };
      const lock = !r.own(rows[from]?.layer.id ?? '').locked;
      const n = lockableLayers(d, r, ids).length;
      return {
        states: layersToLock(d, r, ids, lock),
        label: `${lock ? 'Zamčená' : 'Odemčená'} · ${layersWord(n)}`,
      };
    },
    write,
  };
}
