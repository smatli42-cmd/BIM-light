// Nástroje 2D kresby (základ 22) a jejich druh: Čára, Řetězová čára, Oblouk, Kružnice, Obdélník, Šrafa.
import type { ToolId } from '../../types.ts';

export type DraftToolKind = 'line' | 'polyline' | 'arc' | 'circle' | 'rect' | 'hatch';

export const DRAFT_TOOL_KIND: Readonly<Partial<Record<ToolId, DraftToolKind>>> = {
  draftLine: 'line',
  draftPolyline: 'polyline',
  draftArc: 'arc',
  draftCircle: 'circle',
  draftRect: 'rect',
  draftHatch: 'hatch',
};

export const DRAFT_TOOLS = Object.keys(DRAFT_TOOL_KIND) as ToolId[];
export const isDraftTool = (id: ToolId): boolean => id in DRAFT_TOOL_KIND;

export const DRAFT_TOOL_LABEL: Readonly<Record<DraftToolKind, string>> = {
  line: 'Čára',
  polyline: 'Řetězová čára',
  arc: 'Oblouk',
  circle: 'Kružnice',
  rect: 'Obdélník',
  hatch: 'Šrafa',
};
