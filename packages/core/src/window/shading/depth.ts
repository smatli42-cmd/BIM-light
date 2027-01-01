// Vnitřní hloubka kastlíku podle lamely a nabídka hloubky, která se před nosnou stěnu vejde
// (nálezy z praxe 1. 1. 2027; zdroje hodnot v docs/STAV-zaluzie.md, Rozhodl Code 20).
import type { ShadingBox } from './box.ts';
import { BLINDS, BLIND_DEPTH, isBlind, MIN_REAR } from './library.ts';
import type { ShadingKind, WindowShading } from './types.ts';

/** Hloubka, kterou dostane nové stínění zapsanou; `undefined` = spočítaná vyjde stejně (size.ts). */
export const newDepth = (kind: ShadingKind | undefined): number | undefined =>
  kind && isBlind(kind) && BLINDS[kind].depth !== BLIND_DEPTH ? BLINDS[kind].depth : undefined;

/** Hloubka z nastavení tak, jak platí: žaluzie z dřívějška bez zapsané hloubky má dál svou, i když nová by měla jinou. */
export const keptDepth = (w: WindowShading): number | null =>
  w.boxDepth ?? (newDepth(w.kind) === undefined ? null : BLIND_DEPTH);

export const innerDepthOf = (b: ShadingBox): number => b.depth[1] - b.depth[0] - b.front;

/** Nejmenší hloubka podle výrobců; u rolety a screenu ji určuje schránka. */
export const usualDepth = (kind: ShadingKind): number | null => (isBlind(kind) ? BLINDS[kind].depth : null);

export interface DepthOffer {
  /** Vnitřní hloubka po 5 mm a kolik izolace za kastlíkem zbude (mm). */
  readonly depth: number;
  readonly rear: number;
}

/** Nejbližší menší hloubka, která se vejde; null = vejde se, nebo by se do ní nevešla ani lamela. */
export function depthOffer(b: ShadingBox): DepthOffer | null {
  const { kind } = b.values;
  if (b.mount === 'exposed' || b.rear > -1e-6 || !isBlind(kind)) return null;
  const free = innerDepthOf(b) + b.rear;
  const depth = Math.floor((free + 1e-6) / 5) * 5;
  return depth < BLINDS[kind].slat ? null : { depth, rear: free - depth };
}

/** Nabídka jednou větou: hloubka, zbylá izolace a co říkají výrobci. */
export function offerText(b: ShadingBox, o: DepthOffer): string {
  const { kind } = b.values;
  const usual = usualDepth(kind) ?? 0;
  const narrow = BLINDS['Z-70'].depth;
  const shallow =
    o.depth < usual
      ? `; výrobci pro ${kind} udávají ${usual} mm${o.depth >= narrow ? `, pro Z-70 stačí ${narrow} mm` : ''}`
      : '';
  return `vejde se hloubka ${o.depth} mm a za kastlíkem zbude jen ${Math.round(o.rear)} mm izolace (rozumné je aspoň ${MIN_REAR} mm)${shallow}`;
}
