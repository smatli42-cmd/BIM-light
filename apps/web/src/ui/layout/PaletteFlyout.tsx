// Skupina nástrojů v levé paletě jedním tlačítkem (Kreslit / Šrafy / Kóty 2D, ED3 / ED4; AutoCAD rozbalovací
// tlačítko, Archicad skupina v Toolboxu): ikona aktivního, jinak posledního použitého nástroje; levý klik otevře
// nabídku vpravo se všemi nástroji skupiny (pravý klik totéž). Stejně jako svislá lišta výkresu.
import { useState } from 'preact/hooks';
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import type { Session } from '../../session/session.ts';
import { useCloseOutside } from '../bottom/OsnapMenu.tsx';
import { groupFace, rememberTool } from '../draft-edit/last-tool.ts';
import { Icon } from '../icons/Icon.tsx';

export function PaletteFlyout({ s, group, label }: { s: Session; group: string; label: string }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const box = useCloseOutside(!!at, () => setAt(null));
  const tools = DRAFT_EDIT_TOOLS.filter((d) => d.group === group);
  const face = groupFace(group, tools, s.tool.id);
  const on = tools.some((d) => d.tool === s.tool.id);
  const open = (e: MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setAt(at ? null : { x: r.right + 4, y: r.top });
  };
  return (
    <span class="palette-flyout" ref={box}>
      <button
        class={`icon-btn${on ? ' on' : ''}`}
        data-testid={`palette-group-${group}`}
        aria-pressed={on}
        aria-haspopup="menu"
        aria-expanded={!!at}
        title={`${label} – ${face.label}`}
        onClick={open}
        onContextMenu={(e) => (e.preventDefault(), open(e))}
      >
        <Icon name={face.icon} size={24} />
        <span class="flyout-mark" aria-hidden="true" />
      </button>
      {at && (
        <div class="palette-flyout-menu" role="menu" style={{ left: `${at.x}px`, top: `${at.y}px` }}>
          <div class="bar-sec-title">{label}</div>
          {tools.map((d) => (
            <button
              key={d.tool}
              role="menuitem"
              class={s.tool.id === d.tool ? 'on' : ''}
              data-testid={`tool-${d.tool}`}
              title={s.registry.get(d.command)?.description ?? ''}
              onClick={() => (rememberTool(group, d.tool), s.setTool(d.tool), setAt(null))}
            >
              <Icon name={d.icon} size={20} />
              <span>{d.label}</span>
              <span class="muted">{d.alias[0]}</span>
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
