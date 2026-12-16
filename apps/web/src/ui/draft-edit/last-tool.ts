// Poslední použitý nástroj skupiny (Kreslit / Šrafy / Kóty 2D): tlačítko skupiny v paletě půdorysu i ve svislé
// liště výkresu ukazuje aktivní nástroj, jinak naposledy vybraný, jinak první (AutoCAD rozbalovací tlačítko).
import type { DraftEditDef } from '../../interaction/tools/draft-edit/toolset.ts';
import type { ToolId } from '../../interaction/types.ts';

const last = new Map<string, ToolId>();

export function rememberTool(group: string, tool: ToolId) {
  last.set(group, tool);
}

/** Nástroj na tváři tlačítka skupiny. */
export function groupFace(group: string, tools: readonly DraftEditDef[], active: ToolId): DraftEditDef {
  return (
    tools.find((d) => d.tool === active) ??
    tools.find((d) => d.tool === last.get(group)) ??
    (tools[0] as DraftEditDef)
  );
}
