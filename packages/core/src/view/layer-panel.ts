// Pravidla panelu Vrstvy (docs/maketa-panel-hladin.md, část 4): co řádek vrstvy ukazuje (vlastní stav, čím je
// přebitý, smíšený stav podkategorií, zámek) a jaké stavy zapíše klik, sjednocení, tažení, „jen tato“ a zámek.
// Výsledek je vždy jedna změna `id vrstvy → stav` pro příkaz *.setLayerStates (jeden krok Zpět); vrstva, která
// se vrací ke stavu podle stylu nebo kombinace, dostane null (místní úprava se zruší, ne přepíše).
import type { Id } from '../ids/index.ts';
import { modeOf, patchLayerState, type LayerStatePatch } from '../style/layer-mode.ts';
import { layerChildren, layerPath } from '../style/layer-tree.ts';
import { HATCH_ROOT } from '../style/presets/layer-tree.ts';
import type { DisplaySettings, Layer, LayerMode, LayerState } from '../style/types.ts';

/** Změna stavů více vrstev; null = zrušit místní úpravu vrstvy (zpět podle stylu / kombinace). */
export type LayerStatesPatch = Readonly<Record<Id, LayerStatePatch | null>>;

/** Odkud se stavy čtou: vlastní stav vrstvy a stav podle stylu (chybí při úpravě samotné kombinace). */
export interface LayerReader {
  own(id: Id): LayerState;
  base?(id: Id): LayerState;
}

export interface LayerRowState {
  readonly mode: LayerMode;
  /** Nejbližší skrytý / šedý rodič, který vlastní stav přebíjí (děti si ho pamatují). */
  readonly hiddenBy: Layer | null;
  readonly greyBy: Layer | null;
  /** Kolik podkategorií je vidět jinak než rodič, podle stavu (značky smíšeného stavu). */
  readonly mixed: Readonly<Partial<Record<LayerMode, number>>>;
  /** Mají všechny podkategorie stejný vlastní stav jako rodič? (jinak je druhý klik sjednotí) */
  readonly uniform: boolean;
  readonly locked: boolean;
  /** Zamčený rodič; podkategorie pak samy odemknout nejdou. */
  readonly lockedBy: Layer | null;
}

/** Podkategorie vrstvy všech úrovní, v pořadí stromu. */
export function layersBelow(d: DisplaySettings, id: Id): Layer[] {
  return layerChildren(d, id).flatMap((c) => [c, ...layersBelow(d, c.id)]);
}

/** Šrafy nejsou prvky: nejdou vybrat, zámek by neměl účinek (H1c, pravidlo 11). */
export const hasLayerLock = (l: Layer): boolean =>
  l.key !== HATCH_ROOT && !l.key?.startsWith(`${HATCH_ROOT}.`);

/** Jak je podkategorie `path[0]` vidět pod rodičem (skrytý přebije vše, šedý jen normální). */
function modeUnder(own: (id: Id) => LayerState, path: readonly Layer[]): LayerMode {
  let mode: LayerMode = 'normal';
  for (const l of path) {
    const m = modeOf(own(l.id));
    if (m === 'hidden') return 'hidden';
    if (m === 'halftone') mode = 'halftone';
  }
  return mode;
}

function mixedBelow(
  d: DisplaySettings,
  own: LayerReader['own'],
  id: Id,
  below: readonly Layer[],
): Partial<Record<LayerMode, number>> {
  const mode = modeOf(own(id));
  const out: Partial<Record<LayerMode, number>> = {};
  if (mode === 'hidden') return out;
  for (const c of below) {
    const path = layerPath(d, c.id);
    const m = modeUnder(own, path.slice(0, path.findIndex((l) => l.id === id) + 1));
    if (m !== mode) out[m] = (out[m] ?? 0) + 1;
  }
  return out;
}

/** Vše, co řádek vrstvy v panelu ukazuje. */
export function layerRowState(d: DisplaySettings, own: LayerReader['own'], id: Id): LayerRowState {
  const parents = layerPath(d, id).slice(1);
  const st = own(id);
  const mode = modeOf(st);
  const below = layersBelow(d, id);
  const hiddenBy = parents.find((p) => modeOf(own(p.id)) === 'hidden') ?? null;
  const grey = parents.find((p) => modeOf(own(p.id)) === 'halftone') ?? null;
  return {
    mode,
    hiddenBy,
    greyBy: hiddenBy || mode === 'hidden' ? null : grey,
    mixed: mixedBelow(d, own, id, below),
    uniform: below.every((c) => modeOf(own(c.id)) === mode),
    locked: st.locked,
    lockedBy: parents.find((p) => own(p.id).locked) ?? null,
  };
}

const same = (a: LayerState, b: LayerState) =>
  a.visible === b.visible && a.locked === b.locked && !a.halftone === !b.halftone;

/** Jen skutečné změny; návrat ke stavu podle stylu = null. */
function changes(r: LayerReader, patches: ReadonlyMap<Id, LayerStatePatch>): LayerStatesPatch {
  const out: Record<Id, LayerStatePatch | null> = {};
  for (const [id, p] of patches) {
    const cur = r.own(id);
    const next = patchLayerState(cur, p);
    if (same(next, cur)) continue;
    const base = r.base?.(id);
    out[id] = base && same(next, base) ? null : p;
  }
  return out;
}

const each = (ids: readonly Id[], p: LayerStatePatch) => new Map(ids.map((id) => [id, p] as const));

/** Stav vrstvám `ids` (klik, tažení přes sloupec, Shift + klik, výběr řádků, Všechny vrstvy). */
export const layersToMode = (r: LayerReader, ids: readonly Id[], mode: LayerMode): LayerStatesPatch =>
  changes(r, each(ids, { mode }));

/** Druhý klik na aktivní ikonu rodiče: podkategorie dostanou jeho stav (pravidlo 3). */
export const unifyLayer = (d: DisplaySettings, r: LayerReader, id: Id): LayerStatesPatch =>
  layersToMode(
    r,
    layersBelow(d, id).map((l) => l.id),
    modeOf(r.own(id)),
  );

/** Vrstvy z `ids`, kterým jde zámek přepnout: ne šrafy a ne pod zamčeným rodičem mimo `ids` (pravidlo 11). */
export function lockableLayers(d: DisplaySettings, r: LayerReader, ids: readonly Id[]): Id[] {
  const set = new Set(ids);
  return ids.filter((id) => {
    const [l, ...parents] = layerPath(d, id);
    return !!l && hasLayerLock(l) && parents.every((p) => set.has(p.id) || !r.own(p.id).locked);
  });
}

export const layersToLock = (
  d: DisplaySettings,
  r: LayerReader,
  ids: readonly Id[],
  locked: boolean,
): LayerStatesPatch => changes(r, each(lockableLayers(d, r, ids), { locked }));

/** Jen tato (pravidlo 7): vrstva Normální, ostatní téže úrovně (`siblings`) Skryté. */
export const soloLayer = (r: LayerReader, id: Id, siblings: readonly Id[]): LayerStatesPatch =>
  changes(r, new Map(siblings.map((s) => [s, { mode: s === id ? 'normal' : 'hidden' }] as const)));

/** Platí „jen tato“ pořád? (po další změně už druhý Alt + klik nemá co vracet) */
export const isSoloLayer = (r: LayerReader, id: Id, siblings: readonly Id[]): boolean =>
  siblings.every((s) => modeOf(r.own(s)) === (s === id ? 'normal' : 'hidden'));

/** Vrátí zapamatované viditelnosti (druhý Alt + klik); zámky změněné mezitím zůstanou. */
export const restoreLayers = (r: LayerReader, saved: ReadonlyMap<Id, LayerMode>): LayerStatesPatch =>
  changes(r, new Map([...saved].map(([id, mode]) => [id, { mode }] as const)));
