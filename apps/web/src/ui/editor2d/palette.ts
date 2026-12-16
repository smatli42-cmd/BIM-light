// Paleta okna Editoru 2D (ED2b, vzor CADcraft „Sady nástrojů“): skupiny Kreslit, Šrafy, Blok, Upravit, Text,
// Kóta. Jeden seznam – nový nástroj (ED3 elipsa, spline…, ED4 kóty oblouků) se přidá jednou položkou do své
// skupiny: `tool(id, ikona)` pro nástroj kreslení z DRAFT_DRAW_TOOLS, `action(…)` pro akci okna. Úpravy se
// berou celé z DRAFT_EDIT_TOOLS (jedna sada pro všechny plochy, hlídač tools/kresleni-plochy.test.mjs).
import {
  DRAFT_DRAW_TOOLS,
  EDITOR2D_ACTIONS,
  type AliasTarget,
  type Editor2DAction,
} from '../../interaction/editor2d/aliases.ts';
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { IconName } from '../icons/paths.ts';

export interface PaletteItem {
  readonly id: string;
  readonly icon: IconName;
  /** Popisek s hlavní zkratkou příkazového řádku. */
  readonly title: string;
  readonly target: AliasTarget;
}

export interface PaletteGroup {
  readonly id: string;
  readonly name: string;
  readonly items: readonly PaletteItem[];
}

function tool(id: ToolId, icon: IconName): PaletteItem {
  const d = DRAFT_DRAW_TOOLS.find((x) => x.tool === id);
  const label = d?.label ?? id;
  return { id, icon, title: `${label} (${d?.alias[0] ?? ''})`, target: { kind: 'tool', tool: id, label } };
}

function action(a: Editor2DAction, icon: IconName, hint: string): PaletteItem {
  const d = EDITOR2D_ACTIONS.find((x) => x.action === a);
  const label = d?.label ?? a;
  const id = a === 'base' || a === 'dim' || a === 'select' ? a : `action-${a}`;
  return {
    id,
    icon,
    title: `${label} (${d?.alias[0] ?? ''})${hint}`,
    target: { kind: 'action', action: a, label },
  };
}

/** Nástroje motoru úprav do skupiny palety podle `group` (ED3 / ED4: kreslení, šrafa, kóty; jinak Upravit). */
const edits = (g: 'draw' | 'hatch' | 'edit' | 'dim'): PaletteItem[] =>
  DRAFT_EDIT_TOOLS.filter((d) => (d.group ?? 'edit') === g).map((d) => ({
    id: d.tool,
    icon: d.icon,
    title: `${d.label} (${d.alias[0] ?? ''})`,
    target: { kind: 'tool', tool: d.tool, label: d.label },
  }));

export const EDITOR_PALETTE: readonly PaletteGroup[] = [
  {
    id: 'draw',
    name: 'Kreslit',
    items: [
      action('select', 'select', ' – klik vybere, tah úchytu posune bod'),
      tool('draftLine', 'draft-line'),
      tool('draftPolyline', 'draft-polyline'),
      tool('draftArc', 'draft-arc'),
      tool('draftCircle', 'circle-center'),
      tool('draftRect', 'rect'),
      ...edits('draw'),
    ],
  },
  { id: 'hatch', name: 'Šrafy', items: [tool('draftHatch', 'hatch'), ...edits('hatch')] },
  {
    id: 'block',
    name: 'Blok',
    items: [action('base', 'cad-base-point', ' – klik nebo x;y na příkazovém řádku')],
  },
  { id: 'edit', name: 'Upravit', items: edits('edit') },
  { id: 'text', name: 'Text', items: [tool('draftText', 'draft-text'), tool('draftLabel', 'draft-label')] },
  {
    id: 'dim',
    name: 'Kóta',
    items: [
      action('dim', 'dimension', ' – i od bodu vložení; dvojklik na kótu přepíše číslo'),
      ...edits('dim'),
    ],
  },
];
