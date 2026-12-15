// Lišta nástrojů okna Editoru 2D (ED2): kreslení 2D (stejné nástroje jako v půdorysu a na výkrese),
// Bod vložení ⊕, Kóta a celá sada úprav ED1 (DRAFT_EDIT_TOOLS – hlídač tools/kresleni-plochy.test.mjs).
// Popisek tlačítka nese zkratku příkazového řádku (L, PL, O, F…).
import { DRAFT_DRAW_TOOLS, type AliasTarget } from '../../interaction/editor2d/aliases.ts';
import type { Editor2DInput } from '../../interaction/editor2d/host.ts';
import { runTarget } from '../../interaction/editor2d/keys.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import { DraftEditButtons } from '../draft-edit/DraftEditButtons.tsx';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

const DRAW_ICON: Partial<Record<ToolId, IconName>> = {
  draftLine: 'draft-line',
  draftPolyline: 'draft-polyline',
  draftArc: 'draft-arc',
  draftCircle: 'circle-center',
  draftRect: 'rect',
  draftHatch: 'hatch',
  draftText: 'draft-text',
  draftLabel: 'draft-label',
};

const editLabel = (tool: ToolId) => DRAFT_EDIT_TOOLS.find((d) => d.tool === tool)?.label ?? tool;

function Btn(p: { id: string; icon: IconName; title: string; on: boolean; run: () => void }) {
  return (
    <button
      class={p.on ? 'on' : ''}
      data-testid={`editor2d-tool-${p.id}`}
      aria-pressed={p.on}
      title={p.title}
      onClick={p.run}
    >
      <Icon name={p.icon} size={20} />
    </button>
  );
}

export function Editor2DTools({ s, h }: { s: Session; h: Editor2DInput | null }) {
  const go = (t: AliasTarget) => {
    if (!h) return;
    h.line.remember(t);
    runTarget(h, t);
    s.changed();
  };
  const draftOn = (tool: ToolId) => h?.mode === 'draft' && s.tool.id === tool;
  return (
    <div class="ed2-tools" data-testid="editor2d-tools">
      <Btn
        id="select"
        icon="select"
        title="Výběr (SEL) – klik vybere, tah úchytu posune bod"
        on={draftOn('select')}
        run={() => go({ kind: 'action', action: 'select', label: 'Výběr' })}
      />
      {DRAFT_DRAW_TOOLS.map((d) => (
        <Btn
          key={d.tool}
          id={d.tool}
          icon={DRAW_ICON[d.tool] ?? 'draft-line'}
          title={`${d.label} (${d.alias[0] ?? ''})`}
          on={draftOn(d.tool)}
          run={() => go({ kind: 'tool', tool: d.tool, label: d.label })}
        />
      ))}
      <span class="elev-tools-sep" aria-hidden="true" />
      <Btn
        id="base"
        icon="tile-origin"
        title="Bod vložení (B) – klik nebo x;y na příkazovém řádku"
        on={h?.mode === 'base'}
        run={() => go({ kind: 'action', action: 'base', label: 'Bod vložení' })}
      />
      <Btn
        id="dim"
        icon="dimension"
        title="Kóta (DIM) – i od bodu vložení; dvojklik na kótu přepíše číslo a posune kresbu"
        on={h?.mode === 'dim'}
        run={() => go({ kind: 'action', action: 'dim', label: 'Kóta' })}
      />
      <DraftEditButtons s={s} always pick={(tool) => go({ kind: 'tool', tool, label: editLabel(tool) })} />
    </div>
  );
}
