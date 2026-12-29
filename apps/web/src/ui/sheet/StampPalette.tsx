// Paleta editoru razítka podle schválené makety (revize rozhraní R3): stejná komponenta
// jako hlavní paleta – Výběr, Kreslit (rodiny Kreslit 2D), Popsat (Kóta, Text), Razítko (Pole, Logo) a Upravit.
// Stojí vlevo od papíru (lišta v papíru zmizí); dokud editor razítka není samostatné okno s lištou B (R7),
// jsou úpravy ve skupině Upravit (Rozhodl Code R3). Klíče tlačítek zůstávají: title-block-tool-<klíč>
// u nástrojů razítka, edit-tool-<nástroj> u ostatních nástrojů 2D kresby.
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { GroupPalette, type PalEntry } from '../palette/GroupPalette.tsx';
import { DRAW_FAMILIES } from '../palette/main-sets.ts';
import type { PalGroup, PalTool } from '../palette/pal-model.ts';
import type { BlockInput } from './block-input.ts';
import { describeTool } from '../layout/tool-defs.ts';
import { active, TOOLS, type ToolDef } from './title-block-tools.ts';

const byTool = (tool: ToolId) => TOOLS.find((x) => x.tool === tool);

/** Klíč tlačítka: nástroj razítka podle svého klíče, ostatní nástroj 2D kresby jako v liště úprav. */
const idOf = (tool: ToolId) => (byTool(tool) ? `title-block-tool-${byTool(tool)?.key}` : `edit-tool-${tool}`);
const remap = (x: PalTool): PalTool =>
  x.family ? { ...x, family: x.family.map(remap) } : { ...x, id: idOf(x.tool ?? 'select') };
const key = (k: string, label: string): PalTool => ({ id: `title-block-tool-${k}`, label });

const SELECT = key('select', 'Výběr');

const EDITS = DRAFT_EDIT_TOOLS.filter((d) => (d.group ?? 'edit') === 'edit');

export const STAMP_GROUPS: readonly PalGroup[] = [
  { id: 'draw', name: 'Kreslit', tools: DRAW_FAMILIES.map(remap) },
  { id: 'note', name: 'Popsat', tools: [key('dim', 'Kóta'), key('text', 'Text')] },
  { id: 'stamp', name: 'Razítko', tools: [key('field', 'Pole'), key('logo', 'Logo')] },
  { id: 'edit', name: 'Upravit', tools: EDITS.map((d) => ({ id: `edit-tool-${d.tool}`, label: d.label })) },
];

/** Ostatní nástroje kresby (oblouk, křivka…, úpravy) jako nástroj razítka v režimu kresby. */
const ALL_DRAW = [...DRAW_FAMILIES.flatMap((f) => f.family ?? [f]), ...EDITS];

export function StampPalette(p: { s: Session; input: BlockInput | null; pick: (t: ToolDef) => void }) {
  const { s, input, pick } = p;
  const on = active(s, input);
  const tools = new Map<string, PalEntry>();
  for (const t of TOOLS)
    tools.set(`title-block-tool-${t.key}`, {
      icon: t.icon,
      hint: t.label,
      pressed: on === t.key,
      run: () => pick(t),
    });
  for (const d of ALL_DRAW) {
    const tool = d.tool as ToolId;
    if (byTool(tool) || !d.icon) continue;
    const def = DRAFT_EDIT_TOOLS.find((x) => x.tool === tool);
    tools.set(`edit-tool-${tool}`, {
      icon: d.icon,
      hint: def && describeTool(s, def).description,
      pressed: input?.mode === 'draft' && s.tool.id === tool,
      run: () => pick({ key: tool, icon: d.icon ?? 'select', label: '', tool, mode: 'draft' }),
    });
  }
  return (
    <GroupPalette
      label="Nástroje razítka"
      testid="title-block-tools"
      select={SELECT}
      groups={STAMP_GROUPS}
      tools={tools}
    />
  );
}
