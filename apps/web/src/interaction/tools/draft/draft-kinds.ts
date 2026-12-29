// Nástroje 2D kresby (základ 22) a jejich druh: Čára, Řetězová čára, Oblouk, Kružnice, Obdélník, Šrafa,
// Text a Popiska (STAV-interier 2, 3).
import type { ToolId } from '../../types.ts';

export type DraftToolKind = 'line' | 'polyline' | 'arc' | 'circle' | 'rect' | 'hatch' | 'text' | 'label';

export const DRAFT_TOOL_KIND: Readonly<Partial<Record<ToolId, DraftToolKind>>> = {
  draftLine: 'line',
  draftPolyline: 'polyline',
  draftArc: 'arc',
  draftCircle: 'circle',
  draftRect: 'rect',
  draftHatch: 'hatch',
  draftText: 'text',
  draftLabel: 'label',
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
  text: 'Text',
  label: 'Popiska',
};

/** Hláška po nakreslení. */
export const DRAFT_DONE: Readonly<Record<DraftToolKind, string>> = {
  line: 'Čára nakreslena.',
  polyline: 'Řetězová čára nakreslena.',
  arc: 'Oblouk nakreslen.',
  circle: 'Kružnice nakreslena.',
  rect: 'Obdélník nakreslen.',
  hatch: 'Šrafa nakreslena.',
  text: 'Text vložen.',
  label: 'Popiska vložena.',
};
