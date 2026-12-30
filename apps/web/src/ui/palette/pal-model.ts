// Paleta nástrojů C podle schválené makety (revize rozhraní R3, varianta B): Výběr nahoře, pod ním skupiny
// s nadpisem ve dvou sloupcích. V nízkém okně se od spodní skupiny sloučí příbuzné nástroje pod jednu ikonu
// s trojúhelníkem (rodina), a když ani to nestačí, sbalí se celá skupina do jednoho tlačítka – Modelovat
// (první skupina) nikdy, nic se neposouvá. Stejná data pro hlavní paletu, výkres, Editor 2D, razítko i skříň;
// sada nástrojů je jen seznam, akci a ikonu dodá ten, kdo paletu ukazuje (mapa podle `id`).
import type { ToolId } from '../../interaction/types.ts';
import type { IconName } from '../icons/paths.ts';

export interface PalTool {
  /** Klíč do mapy akcí a data-testid tlačítka. */
  readonly id: string;
  readonly label: string;
  /** Příbuzné nástroje (rodina); první je nástroj ikony. */
  readonly family?: readonly PalTool[];
  /** Klik na rodinu rovnou zapne její první nástroj (nástroje kreslení); jinak jen otevře nabídku. */
  readonly arm?: boolean;
  /** První klik jen zapne první nástroj, nabídku otevře až další (jinak by zakryla panel nástroje). */
  readonly quiet?: boolean;
  /** Nástroj, který vždy otevře nabídku svých režimů (Na plochu v editoru skříně, Předmět), bez trojúhelníku. */
  readonly menu?: readonly PalTool[];
  /** Ikona, nástroj plochy nebo akce okna – pro mapu akcí sady (hlavní paleta, výkres, Editor 2D, razítko). */
  readonly icon?: IconName;
  readonly tool?: ToolId;
  readonly action?: string;
}

export interface PalGroup {
  readonly id: string;
  readonly name: string;
  readonly tools: readonly PalTool[];
}

/** Sada palety: Výběr a skupiny. */
export interface PalSet {
  readonly select: PalTool;
  readonly groups: readonly PalGroup[];
}

/** Všechny nástroje skupiny bez rodin (rozbalená skupina). */
export const flatTools = (g: PalGroup): readonly PalTool[] => g.tools.flatMap((x) => x.family ?? [x]);

/** Nabídka sbalené skupiny: všechno včetně položek z nabídek nástrojů. */
export const menuTools = (g: PalGroup): readonly PalTool[] =>
  g.tools.flatMap((x) => x.family ?? [x]).flatMap((x) => x.menu ?? [x]);

/** Každý nástroj sady jednou (pro mapu akcí). */
export function setTools(set: PalSet): readonly PalTool[] {
  const all = [set.select, ...set.groups.flatMap(menuTools)];
  return all.filter((x, i) => all.findIndex((y) => y.id === x.id) === i);
}

/** 0 = všechny nástroje, 1 = příbuzné pod jednou ikonou, 2 = celá skupina jedním tlačítkem. */
export type Level = 0 | 1 | 2;

/** Výšky makety v rem (1 rem = 12 px): tlačítko Výběr s okrajem, nadpis skupiny, řada nástrojů. */
const TOP = 3.75;
const HEAD = 1.83;
const ROW = 2.83;
/** Mezera mezi skupinami bez nadpisů. */
const GAP = 0.25;

function groupHeight(g: PalGroup, level: Level, cols: number): number {
  const n = level === 2 ? 1 : (level ? g.tools : flatTools(g)).length;
  return HEAD + Math.ceil(n / cols) * ROW;
}

/** Výška celé palety (rem) při daném sbalení a počtu sloupců. */
const height = (groups: readonly PalGroup[], lv: readonly Level[], cols: number) =>
  TOP + groups.reduce((n, g, i) => n + groupHeight(g, lv[i] ?? 0, cols), 0);

/** Jak moc se které skupiny sbalí, aby se paleta vešla na výšku `avail` (rem) bez posouvání. */
export function paletteLevels(groups: readonly PalGroup[], avail: number): readonly Level[] {
  const lv: Level[] = groups.map(() => 0);
  for (const l of [1, 2] as const)
    for (let i = groups.length - 1; i >= l - 1 && height(groups, lv, 2) > avail; i--) lv[i] = l;
  return lv;
}

/** Sloupce ikon a zda jsou vidět nadpisy skupin. */
export interface PalLayout {
  readonly cols: number;
  readonly heads: boolean;
}

/** Nejnižší rozvržení; použije se, i kdyby nestačilo. */
const LOWEST: PalLayout = { cols: 6, heads: false };

/** Od nejhezčího rozvržení k nižším. */
const LAYOUTS: readonly PalLayout[] = [
  ...[2, 3, 4].map((cols) => ({ cols, heads: true })),
  ...[3, 4, 5].map((cols) => ({ cols, heads: false })),
];

/**
 * Dva sloupce s nadpisy; v okně tak nízkém, že nestačí ani sbalení (zvětšený notebook), přibudou sloupce a pak
 * zmizí nadpisy – všechny nástroje zůstanou v okně.
 */
export function paletteLayout(
  groups: readonly PalGroup[],
  levels: readonly Level[],
  avail: number,
): PalLayout {
  const need = (l: PalLayout) =>
    height(groups, levels, l.cols) - (l.heads ? 0 : groups.length * (HEAD - GAP));
  return LAYOUTS.find((l) => need(l) <= avail) ?? LOWEST;
}
