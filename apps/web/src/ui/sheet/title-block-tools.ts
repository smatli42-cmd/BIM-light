// Nástroje editoru razítka: režim vstupu (kresba, kóta, pole, logo) a nástroj výkresu. Dosavadní lišta
// v papíru (TitleBlockEditor) i paleta C podle makety (StampPalette, R3) berou tento seznam.
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import type { IconName } from '../icons/paths.ts';
import type { BlockInput, BlockMode } from './block-input.ts';

export interface ToolDef {
  readonly key: string;
  readonly icon: IconName;
  readonly label: string;
  readonly tool?: ToolId;
  readonly mode: BlockMode;
}

export const TOOLS: readonly ToolDef[] = [
  {
    key: 'select',
    icon: 'select',
    label: 'Výběr (klik vybere, tah úchytu posune bod)',
    tool: 'select',
    mode: 'draft',
  },
  { key: 'line', icon: 'draft-line', label: 'Čára', tool: 'draftLine', mode: 'draft' },
  { key: 'rect', icon: 'rect', label: 'Obdélník', tool: 'draftRect', mode: 'draft' },
  { key: 'hatch', icon: 'hatch', label: 'Šrafa / výplň', tool: 'draftHatch', mode: 'draft' },
  {
    key: 'text',
    icon: 'draft-text',
    label: 'Text (pole piš {Název pole})',
    tool: 'draftText',
    mode: 'draft',
  },
  {
    key: 'dim',
    icon: 'dimension',
    label: 'Kóta: klik na bod nebo okraj, na druhý, třetí klik umístí (jen pomůcka, netiskne se)',
    mode: 'dim',
  },
  { key: 'field', icon: 'card', label: 'Pole: klik = Vložit pole', mode: 'field' },
  { key: 'logo', icon: 'paper', label: 'Logo: tah = obdélník loga', mode: 'logo' },
];

export function active(s: Session, input: BlockInput | null): string {
  if (input && input.mode !== 'draft') return input.mode;
  return TOOLS.find((t) => t.tool === s.tool.id)?.key ?? 'select';
}
