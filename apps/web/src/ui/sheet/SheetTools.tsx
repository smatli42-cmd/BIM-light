// Nástroje 2D kresby v okně výkresu (V3 bod 8, přepínač v3): Výběr, Text (T), Čára, Obdélník – stejné nástroje
// jako v půdorysu, kreslí do výkresu (draft.create › sheetId). Vlastnosti vybraného textu ukáže info box vlevo.
import type { Session } from '../../session/session.ts';
import type { ToolId } from '../../interaction/types.ts';
import { Icon } from '../icons/Icon.tsx';
import { DraftEditButtons } from '../draft-edit/DraftEditButtons.tsx';
import type { IconName } from '../icons/paths.ts';

const TOOLS: readonly { tool: ToolId; icon: IconName; label: string }[] = [
  { tool: 'select', icon: 'select', label: 'Výběr (kresba, text; tah úchytu posune)' },
  { tool: 'draftText', icon: 'draft-text', label: 'Text na výkres' },
  { tool: 'draftLine', icon: 'draft-line', label: 'Čára' },
  { tool: 'draftRect', icon: 'rect', label: 'Obdélník' },
];

export function SheetTools({ s }: { s: Session }) {
  return (
    <div class="elev-tools" data-testid="sheet-tools">
      {TOOLS.map((t) => (
        <button
          key={t.tool}
          class={s.tool.id === t.tool ? 'on' : ''}
          data-testid={`sheet-tool-${t.tool}`}
          aria-pressed={s.tool.id === t.tool}
          title={t.label}
          onClick={() => s.setTool(t.tool)}
        >
          <Icon name={t.icon} size={20} />
        </button>
      ))}
      <DraftEditButtons s={s} />
    </div>
  );
}
