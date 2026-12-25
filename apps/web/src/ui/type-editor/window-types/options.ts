// Nabídky voleb typu okna / dveří (docs/maketa-editor-typu.md, oddíl 1): hodnoty dat a jejich názvy na dlaždicích.
import {
  HANDLES,
  ROOF_WINDOW_TEMPLATES,
  type HandleKind,
  type LockKind,
  type PlacementRef,
  type Reveal,
  type RevealWrap,
  type RoofRevealPlane,
  type RoofWindowSpec,
  type Rosette,
  type WindowShapeKind,
  type WindowType,
} from '@bim-light/core';

type Named<T extends string> = readonly (readonly [T, string])[];

export const SHAPES: Named<WindowShapeKind> = [
  ['rect', 'rovná'],
  ['arch', 'půlkruh'],
  ['segment', 'segment'],
  ['slope', 'šikmá'],
  ['round', 'kruh'],
];
export const PLACES: Named<PlacementRef> = [
  ['exterior', 'vnější líc'],
  ['core', 'líc jádra'],
  ['center', 'střed stěny'],
  ['interior', 'vnitřní líc'],
];
export const REVEALS: Named<Reveal['kind']> = [
  ['straight', 'rovné'],
  ['rebate', 'zalomené'],
  ['splay', 'šikmé'],
];
/** Napojení vrstev stěny do ostění (O1). */
export const REVEAL_WRAP_NAMES: Named<RevealWrap> = [
  ['wall', 'podle stěny'],
  ['none', 'nezalamovat'],
];
export const MOUNTS: Named<'standard' | 'recessed'> = [
  ['standard', 'standardní'],
  ['recessed', 'zapuštěná'],
];
export const FLASHINGS: Named<RoofWindowSpec['flashing']> = [
  ['profiled', 'profilovaná'],
  ['flat', 'plochá'],
  ['none', 'bez lemování'],
];
export const CONTROLS: Named<RoofWindowSpec['control']> = [
  ['top', 'madlo nahoře'],
  ['bottom', 'klika dole'],
];
export const PLANES: Named<RoofRevealPlane> = [
  ['horizontal', 'vodorovně'],
  ['vertical', 'svisle'],
  ['normal', 'kolmo ke střeše'],
];
const HANDLE_TILES: Readonly<Record<HandleKind, string>> = {
  none: 'bez',
  window: 'okenní klika',
  lever: 'klika–klika',
  knob: 'klika–koule',
  pull: 'madlo',
  slide: 'posuvné madlo',
  flush: 'mušle',
};
export const ROSETTES: Named<Rosette> = [
  ['rosette', 'rozeta'],
  ['plate', 'štít'],
  ['none', 'bez'],
];
export const LOCKS: Named<LockKind> = [
  ['none', 'bez zámku'],
  ['key', 'obyčejný klíč'],
  ['cylinder', 'vložka'],
  ['wc', 'WC'],
];

export const nameIn = <T extends string>(list: Named<T>, value: T): string =>
  list.find(([v]) => v === value)?.[1] ?? value;

/** Kliky podle druhu: okno má okenní nebo posuvnou, dveře všechny (okenní jen balkonové); nastavená vždy. */
export function handleOptions(t: WindowType): Named<HandleKind> {
  const fits = (k: HandleKind) =>
    t.kind === 'door'
      ? k !== 'window' || t.frame.materialName === 'plast'
      : k === 'none' || k === 'window' || k === 'slide';
  return HANDLES.filter((k) => fits(k) || k === t.hardware.handle).map((k) => [k, HANDLE_TILES[k]]);
}

export const FRAME_MATERIALS: Named<string> = [
  ['plast', 'Plast (PVC)'],
  ['dřevo', 'Dřevo'],
  ['hliník', 'Hliník'],
  ['ocel', 'Ocel'],
];
export const FRAME_COLORS: Named<string> = [
  ['#f2f2f2', 'bílá'],
  ['#e8e8e8', 'světle šedá'],
  ['#3b3b3b', 'antracit'],
  ['#d9bf94', 'borovice, lak'],
  ['#b5793f', 'zlatý dub'],
  ['#6b4a32', 'ořech'],
];

/** Rozměrové kódy ze šablon: „78/118“ → rám 780 × 1 180. */
export const ROOF_CODES: readonly string[] = [
  ...new Set(ROOF_WINDOW_TEMPLATES.map((t) => t.roof?.code ?? '').filter(Boolean)),
].sort((a, b) => a.localeCompare(b, 'cs', { numeric: true }));

/** Rám (mm) podle kódu „78/118“; vlastní kód výrobce rozměr neříká. */
export function sizeOfCode(code: string): { width: number; height: number } | null {
  const m = /^\s*(\d{2,3})\s*[/x×]\s*(\d{2,3})\s*$/.exec(code);
  return m ? { width: Number(m[1]) * 10, height: Number(m[2]) * 10 } : null;
}

/** Tloušťka křídla platí jen pro plné křídlo; prosklené má tloušťku podle rámu. */
export const hasSolidLeaf = (g: WindowType['grid']): boolean =>
  g.kind === 'panel' ? g.fill === 'solid' : g.children.some(hasSolidLeaf);
