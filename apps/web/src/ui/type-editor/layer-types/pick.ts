// Vybraná vrstva a výškový pás otevřeného typu. Výběr drží vrstvu, ne její pořadí: po Zpět se posune s ní. Přežije i
// odchod do záložky Materiály (výběr materiálu přes „Materiály…“).
import type { WallLayer } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../../session/session.ts';
import { compositionOf, coreIndex, type LayerKind } from './ctx.ts';

interface Pick {
  readonly key: string;
  readonly band: number;
  readonly layer: number | null;
}
interface Seen {
  readonly pick: Pick;
  readonly layers: readonly WallLayer[];
  readonly layer: number | null;
}
const memory = new WeakMap<Session, Pick>();

/** Vrstva s podrobnostmi po otevření typu: u střechy krokve, jinak druhá ve výpisu (první bývá jen povrch). */
const firstPick = (kind: LayerKind, layers: readonly WallLayer[]): number =>
  kind === 'roofType' ? Math.max(0, coreIndex(layers)) : Math.max(0, layers.length - 2);

/** Kde je vrstva `i` ze seznamu `before` v seznamu `now` (upravená nebo smazaná: stejné pořadí). */
export function followLayer(before: readonly WallLayer[], i: number, now: readonly WallLayer[]): number {
  const at = now.indexOf(before[i] as WallLayer);
  return at >= 0 ? at : Math.min(i, now.length - 1);
}

export function usePick(s: Session, kind: LayerKind, id: string) {
  const [chosen, setChosen] = useState<Pick | null>(() => memory.get(s) ?? null);
  const seen = useRef<Seen | null>(null);
  const top = (s.model.wallTypes[id]?.bands.length ?? 1) - 1;
  const band = chosen?.key === id ? Math.min(chosen.band, top) : top;
  const layers = compositionOf(s.model, { kind, id, band })?.layers ?? [];
  const last = seen.current;
  const pick =
    chosen?.key === id
      ? chosen
      : last?.pick.key === id && last.pick !== chosen
        ? last.pick
        : { key: id, band, layer: firstPick(kind, layers) };
  const from = last?.pick === pick ? last : { layers, layer: pick.layer };
  const layer =
    from.layer === null || !layers.length
      ? null
      : from.layers === layers
        ? Math.min(from.layer, layers.length - 1)
        : followLayer(from.layers, from.layer, layers);
  seen.current = { pick, layers, layer };
  const set = (p: Pick) => {
    memory.set(s, p);
    setChosen(p);
  };
  return {
    band,
    layer,
    select: (l: number | null) => set({ key: id, band, layer: l }),
    setBand: (b: number) => set({ key: id, band: b, layer: null }),
  };
}
