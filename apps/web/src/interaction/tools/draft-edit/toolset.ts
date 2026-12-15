// Sada úprav 2D kresby (ED1, návrh Editor 2D -2, 4.2 a 4.6): jeden seznam pro každou plochu s 2D kresbou
// (půdorys, řez, výkres, razítko; později Editor 2D). Lišty ploch ho jen vykreslí (EditBar), hlídač
// tools/kresleni-plochy.test.mjs kontroluje, že ho každá plocha nabízí a připojuje motor úprav.
import type { IconName } from '../../../ui/icons/paths.ts';
import type { ToolId } from '../../types.ts';

export interface DraftEditDef {
  readonly tool: ToolId;
  readonly icon: IconName;
  readonly label: string;
  /** Příkaz jádra (popis pro propisku, základ 15). */
  readonly command: string;
}

export const DRAFT_EDIT_TOOLS: readonly DraftEditDef[] = [
  { tool: 'draftOffset', icon: 'cad-offset', label: 'Odsadit', command: 'draft.offset' },
  { tool: 'draftFillet', icon: 'cad-fillet', label: 'Zaoblit', command: 'draft.fillet' },
  { tool: 'draftChamfer', icon: 'cad-chamfer', label: 'Zkosit', command: 'draft.chamfer' },
  { tool: 'draftBreak', icon: 'cad-break', label: 'Rozdělit', command: 'draft.break' },
  { tool: 'draftJoin', icon: 'cad-join', label: 'Spojit', command: 'draft.join' },
  { tool: 'draftExplode', icon: 'cad-explode', label: 'Rozložit', command: 'draft.explode' },
  { tool: 'draftRotate', icon: 'cad-rotate', label: 'Otočit (i referencí)', command: 'selection.transform' },
  { tool: 'draftScale', icon: 'cad-scale', label: 'Měřítko (i referencí)', command: 'selection.transform' },
  { tool: 'draftStretch', icon: 'cad-stretch', label: 'Protáhnout', command: 'selection.stretch' },
  { tool: 'draftPolar', icon: 'cad-array-polar', label: 'Polární pole', command: 'selection.copyArray' },
  { tool: 'draftGrid', icon: 'cad-array-grid', label: 'Mřížka', command: 'selection.copyArray' },
  { tool: 'draftMatch', icon: 'cad-match', label: 'Kopírovat vlastnosti', command: 'draft.matchProps' },
  { tool: 'draftMeasure', icon: 'cad-measure', label: 'Měřit', command: 'draft.measure' },
];

export const DRAFT_EDIT_IDS: ReadonlySet<ToolId> = new Set(DRAFT_EDIT_TOOLS.map((d) => d.tool));
export const isDraftEditTool = (id: ToolId): boolean => DRAFT_EDIT_IDS.has(id);
