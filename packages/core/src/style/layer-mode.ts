// Stav vrstvy Normální / Šedá / Skrytá (etapa H1b, vzor Revit V/G › Halftone): převod mezi třemi stavy
// řádku stromu a uloženým stavem `{ visible, locked, halftone }` a vzhled šedé (barva prolnutá s bílou).
import type { GraphicEffect, HalftoneLook, LayerMode, LayerState } from './types.ts';

/** Výchozí vzhled šedé: barva čar a výplně napůl prolnutá s bílou, pera beze změny (Revit 50 %). */
export const DEFAULT_HALFTONE: HalftoneLook = { blend: 50 };

export const modeOf = (st: LayerState): LayerMode =>
  !st.visible ? 'hidden' : st.halftone ? 'halftone' : 'normal';

export const LAYER_MODE_NAMES: Readonly<Record<LayerMode, string>> = {
  normal: 'normální',
  halftone: 'šedá',
  hidden: 'skrytá',
};

/** Změna stavu z příkazu: `mode` přebije `visible`; Šedá se pamatuje i při skrytí okem. */
export interface LayerStatePatch {
  readonly visible?: boolean;
  readonly locked?: boolean;
  readonly mode?: LayerMode;
}

export function patchLayerState(cur: LayerState, p: LayerStatePatch): LayerState {
  const visible = p.mode ? p.mode !== 'hidden' : (p.visible ?? cur.visible);
  const halftone = p.mode ? p.mode === 'halftone' : !!cur.halftone;
  return { visible, locked: p.locked ?? cur.locked, ...(halftone ? { halftone: true } : {}) };
}

/** Schéma jedné změny stavu (příkazy vrstev). */
export const LAYER_PATCH_DESCRIPTION =
  'id vrstvy → { visible?, locked?, mode? }; mode = normal | halftone (šedá) | hidden, přebije visible';

function mix(color: string, blend: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m?.[1]) return color;
  const n = parseInt(m[1], 16);
  const t = Math.min(100, Math.max(0, blend)) / 100;
  const ch = (shift: number) => {
    const c = (n >> shift) & 255;
    return Math.round(c + (255 - c) * t)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

/** Efekt šedé nad dosavadní grafikou prvku: prolnutá barva čar a výplně, pak pevné hodnoty stylu. */
export function halftoneEffect(
  current: { readonly lineColor?: unknown; readonly fillColor?: unknown },
  look: HalftoneLook,
): GraphicEffect {
  const out: { lineColor?: string; fillColor?: string } = {};
  if (typeof current.lineColor === 'string') out.lineColor = mix(current.lineColor, look.blend);
  if (typeof current.fillColor === 'string') out.fillColor = mix(current.fillColor, look.blend);
  return { ...out, ...look.effect };
}
