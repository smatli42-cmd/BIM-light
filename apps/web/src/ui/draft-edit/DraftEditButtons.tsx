// Tlačítka úprav 2D kresby (ED1) do svislé lišty plochy (výkres, razítko): celá sada DRAFT_EDIT_TOOLS
// (hlídač tools/kresleni-plochy.test.mjs), popis z registru příkazů jádra (základ 15);
// okno Editoru 2D (ED2) je ukazuje také a v popisku má zkratku příkazového řádku. Kreslení, šrafa a kóty
// ED3 / ED4 jsou po skupinách jedním tlačítkem s nabídkou na levý klik (lišta se nerozroste přes papír).
import { useState } from 'preact/hooks';
import { DRAFT_EDIT_TOOLS, type DraftEditDef } from '../../interaction/tools/draft-edit/toolset.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { groupFace, rememberTool } from './last-tool.ts';

type Props = { s: Session; pick?: ((tool: ToolId) => void) | undefined };

export const DRAFT_GROUPS = [
  { id: 'draw', label: 'Kreslit (tečny, mnohoúhelník, elipsa, křivka)' },
  { id: 'hatch', label: 'Šrafa klikem do oblasti' },
  { id: 'dim', label: 'Kóty 2D (poloměr, průměr, úhel, oblouk, hodnota)' },
] as const;

function ToolButton({
  s,
  pick,
  d,
  done,
}: Props & { d: DraftEditDef; done?: ((tool: ToolId) => void) | undefined }) {
  return (
    <button
      class={s.tool.id === d.tool ? 'on' : ''}
      data-testid={`edit-tool-${d.tool}`}
      aria-pressed={s.tool.id === d.tool}
      title={`${d.label} (${d.alias[0] ?? ''}) – ${s.registry.get(d.command)?.description ?? ''}`}
      onClick={() => {
        if (pick) pick(d.tool);
        else s.setTool(d.tool);
        done?.(d.tool);
      }}
    >
      <Icon name={d.icon} size={20} />
    </button>
  );
}

/** Skupina nástrojů jedním tlačítkem: ikona aktivního (jinak posledního použitého) nástroje, nabídka vedle. */
function GroupButton(p: Props & { id: string; label: string; tools: readonly DraftEditDef[] }) {
  const [open, setOpen] = useState(false);
  const active = p.tools.find((d) => d.tool === p.s.tool.id);
  const face = groupFace(p.id, p.tools, p.s.tool.id);
  return (
    <span class="edit-group">
      <button
        class={active ? 'on' : ''}
        data-testid={`edit-group-${p.id}`}
        aria-expanded={open}
        title={p.label}
        onClick={() => setOpen(!open)}
      >
        <Icon name={face.icon} size={20} />
      </button>
      {open && (
        <span class="edit-group-menu" data-testid={`edit-group-menu-${p.id}`}>
          {p.tools.map((d) => (
            <ToolButton
              key={d.tool}
              s={p.s}
              pick={p.pick}
              d={d}
              done={(t) => (rememberTool(p.id, t), setOpen(false))}
            />
          ))}
        </span>
      )}
    </span>
  );
}

export function DraftEditButtons(p: Props) {
  const edits = DRAFT_EDIT_TOOLS.filter((d) => !d.group || d.group === 'edit');
  return (
    <>
      <span class="elev-tools-sep" aria-hidden="true" />
      {DRAFT_GROUPS.map((g) => {
        const tools = DRAFT_EDIT_TOOLS.filter((d) => d.group === g.id);
        return tools.length ? (
          <GroupButton key={g.id} {...p} id={g.id} label={g.label} tools={tools} />
        ) : null;
      })}
      {edits.map((d) => (
        <ToolButton key={d.tool} s={p.s} pick={p.pick} d={d} />
      ))}
    </>
  );
}
