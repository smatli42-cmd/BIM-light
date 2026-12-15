// Tlačítka úprav 2D kresby (ED1) do svislé lišty plochy (výkres, razítko): celá sada DRAFT_EDIT_TOOLS
// (hlídač tools/kresleni-plochy.test.mjs), popis z registru příkazů jádra (základ 15). Za přepínačem ed1;
// okno Editoru 2D (ED2) je ukazuje vždy (`always`) a v popisku má zkratku příkazového řádku.
import { flag } from '../../flags.ts';
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';

export function DraftEditButtons(p: { s: Session; pick?: (tool: ToolId) => void; always?: boolean }) {
  const { s, pick } = p;
  if (!flag('ed1') && !p.always) return null;
  return (
    <>
      <span class="elev-tools-sep" aria-hidden="true" />
      {DRAFT_EDIT_TOOLS.map((d) => (
        <button
          key={d.tool}
          class={s.tool.id === d.tool ? 'on' : ''}
          data-testid={`edit-tool-${d.tool}`}
          aria-pressed={s.tool.id === d.tool}
          title={`${d.label} (${d.alias[0] ?? ''}) – ${s.registry.get(d.command)?.description ?? ''}`}
          onClick={() => (pick ? pick(d.tool) : s.setTool(d.tool))}
        >
          <Icon name={d.icon} size={20} />
        </button>
      ))}
    </>
  );
}
