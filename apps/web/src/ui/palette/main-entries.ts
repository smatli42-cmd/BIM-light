// Akce palety C v okně programu (R3): nástroj plochy se zapne s.setTool, bublina má zkratku z tabulky kláves
// a popis z registru příkazů (základ 15) – stejně jako dosavadní paleta (tool-defs.ts). Ve 3D okně jsou
// nástroje, které tam nejdou, zašedlé s bublinou „ve 3D zatím nejde“.
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { NOT_IN_3D, TOOLS_3D } from '../../view3d/tool-3d.ts';
import { describeTool, PALETTE, type ToolDef } from '../layout/tool-defs.ts';
import type { PalEntry } from './GroupPalette.tsx';
import { setTools, type PalSet, type PalTool } from './pal-model.ts';

/** Popis nástroje: dosavadní paleta, jinak sada úprav 2D kresby, jinak jen klávesa. */
function defOf(tool: ToolId): ToolDef {
  const d = PALETTE.flat().find((x) => x.tool === tool && !x.flyout);
  if (d) return d;
  const e = DRAFT_EDIT_TOOLS.find((x) => x.tool === tool);
  return e ? { tool, icon: e.icon, command: e.command, label: e.label } : { tool, icon: 'select' };
}

/** Akce nástroje plochy; `pick` nahradí s.setTool (razítko volí nástroj po svém). */
export function toolEntry(
  s: Session,
  x: PalTool,
  others: ReadonlySet<ToolId>,
  pick?: (tool: ToolId) => void,
): PalEntry | null {
  const tool = x.tool;
  if (!tool || !x.icon) return null;
  const d = defOf(tool);
  const info = describeTool(s, d);
  const off = is3DFocused(s) && !TOOLS_3D.has(tool);
  // Metody Stěny (obdélník, oblouk…) drží zvýrazněnou Stěnu; nástroj, který má v sadě vlastní tlačítko, ne.
  const also = (d.also ?? []).filter((a) => !others.has(a));
  return {
    icon: x.icon,
    key: info.key || undefined,
    hint: off ? NOT_IN_3D : info.description || undefined,
    pressed: s.tool.id === tool || also.includes(s.tool.id),
    disabled: off,
    run: () => (pick ? pick(tool) : s.setTool(tool)),
  };
}

/** Mapa akcí celé sady: nástroje plochy a akce okna (`actions` podle PalTool.action). */
export function setEntries(
  s: Session,
  set: PalSet,
  actions: Readonly<Record<string, Omit<PalEntry, 'icon'>>> = {},
  pick?: (tool: ToolId) => void,
): Map<string, PalEntry> {
  const all = setTools(set);
  const tools = new Set(all.flatMap((x) => (x.tool ? [x.tool] : [])));
  const map = new Map<string, PalEntry>();
  for (const x of all) {
    const a = x.action ? actions[x.action] : undefined;
    const e = a ? { icon: x.icon ?? 'select', ...a } : toolEntry(s, x, tools, pick);
    if (e) map.set(x.id, e);
  }
  return map;
}
