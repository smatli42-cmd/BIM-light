// Zkratky příkazového řádku Editoru 2D (ED2, návrh Editor 2D -2; ED1 Rozhodl Code 14): napíšeš `O` Enter
// a spustí se Odsadit, jako v AutoCADu. Nástroje kreslení mají zkratku tady, úpravy u sebe v DRAFT_EDIT_TOOLS
// (jeden seznam pro všechny plochy). Akce okna (bod vložení, kóta, smazat, zpět, celé) jsou jen v Editoru 2D.
import type { ToolId } from '../types.ts';
import { DRAFT_EDIT_TOOLS } from '../tools/draft-edit/toolset.ts';

export interface DrawAliasDef {
  readonly tool: ToolId;
  readonly label: string;
  readonly alias: readonly string[];
}

/** Kreslení 2D (stejné nástroje jako v půdorysu a na výkrese). */
export const DRAFT_DRAW_TOOLS: readonly DrawAliasDef[] = [
  { tool: 'draftLine', label: 'Čára', alias: ['L', 'LINE'] },
  { tool: 'draftPolyline', label: 'Řetězová čára', alias: ['PL', 'PLINE'] },
  { tool: 'draftArc', label: 'Oblouk', alias: ['A', 'ARC'] },
  { tool: 'draftCircle', label: 'Kružnice', alias: ['C', 'CIRCLE'] },
  { tool: 'draftRect', label: 'Obdélník', alias: ['REC', 'RECTANG'] },
  { tool: 'draftHatch', label: 'Šrafa', alias: ['H', 'HATCH'] },
  { tool: 'draftText', label: 'Text', alias: ['T', 'DT', 'TEXT'] },
  { tool: 'draftLabel', label: 'Popiska', alias: ['LE', 'LEADER'] },
];

/** Akce okna Editoru 2D, které nejsou nástrojem plochy. */
export type Editor2DAction = 'base' | 'dim' | 'erase' | 'undo' | 'redo' | 'fit' | 'select';

export const EDITOR2D_ACTIONS: readonly {
  action: Editor2DAction;
  label: string;
  alias: readonly string[];
}[] = [
  { action: 'base', label: 'Bod vložení', alias: ['B', 'BASE'] },
  { action: 'dim', label: 'Kóta', alias: ['DIM', 'DLI'] },
  { action: 'erase', label: 'Smazat výběr', alias: ['E', 'ERASE'] },
  { action: 'undo', label: 'Zpět', alias: ['U', 'UNDO'] },
  { action: 'redo', label: 'Znovu', alias: ['REDO'] },
  { action: 'fit', label: 'Celé (zoom na kresbu)', alias: ['Z', 'ZE', 'ZOOM'] },
  { action: 'select', label: 'Výběr', alias: ['SEL', 'SELECT'] },
];

/** Co zkratka spustí: nástroj plochy, nebo akci okna. */
export type AliasTarget =
  | { readonly kind: 'tool'; readonly tool: ToolId; readonly label: string }
  | { readonly kind: 'action'; readonly action: Editor2DAction; readonly label: string };

function table(): Map<string, AliasTarget> {
  const m = new Map<string, AliasTarget>();
  for (const d of [...DRAFT_DRAW_TOOLS, ...DRAFT_EDIT_TOOLS])
    for (const a of d.alias) m.set(a, { kind: 'tool', tool: d.tool, label: d.label });
  for (const d of EDITOR2D_ACTIONS)
    for (const a of d.alias) m.set(a, { kind: 'action', action: d.action, label: d.label });
  return m;
}

const TABLE = table();

/** Zkratka → cíl; velikost písmen nehraje roli, null = neznámá. */
export function resolveAlias(text: string): AliasTarget | null {
  return TABLE.get(text.trim().toUpperCase()) ?? null;
}

/** Hlavní zkratka nástroje (do popisku tlačítka); null = nemá. */
export function aliasOf(tool: ToolId): string | null {
  const d = [...DRAFT_DRAW_TOOLS, ...DRAFT_EDIT_TOOLS].find((x) => x.tool === tool);
  return d?.alias[0] ?? null;
}

/** Všechny zkratky (nápověda příkazového řádku, test jedinečnosti). */
export function allAliases(): readonly string[] {
  return [...TABLE.keys()];
}
