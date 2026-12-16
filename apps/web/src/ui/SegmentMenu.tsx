// Plovoucí nabídka druhu úseku řetězu stěn (koncepce rozhraní, část 2 I): po prvním kliku u bodu řetězu
// úsečka / tečný oblouk / oblouk bodem; bublina řekne, co se nakreslí. Klávesa M přepíná. Stejná nabídka
// u řetězové čáry a šrafy mnohoúhelníkem (2D kresba). Uhýbá kurzoru (standard ručního kreslení 2.18).
import type { Vec2 } from '@bim-light/core';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { dodgeCursor } from '../interaction/dodge.ts';
import { WallTool } from '../interaction/tools/wall-tool.ts';
import { DraftTool } from '../interaction/tools/draft/draft-tool.ts';
import { SEGMENTS } from '../interaction/tools/wall-segment.ts';
import type { Session } from '../session/session.ts';
import { IconButton } from './icons/Icon.tsx';

/** Ref volby u kotvy: po vykreslení ji posune na opačnou stranu kotvy než kurzor (interaction/dodge.ts). */
function useDodge(anchor: Vec2 | null, cursor: Vec2 | null) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<Vec2 | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent || !anchor) return void (last.current = null);
    const size = { x: el.offsetWidth, y: el.offsetHeight };
    const room = { x: parent.clientWidth, y: parent.clientHeight };
    const p = dodgeCursor({ anchor, cursor, size, room, last: last.current });
    last.current = p;
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
  });
  return ref;
}

export function SegmentMenu({ s }: { s: Session }) {
  const tool = s.tool;
  const t = tool instanceof WallTool || tool instanceof DraftTool ? tool : null;
  const m = t?.segmentMenu() ?? null;
  const at = m ? s.viewport.toScreen(m.at) : null;
  const ref = useDodge(at, s.cursor.inside ? s.cursor.screen : null);
  if (!m || !t || !at) return null;
  return (
    <div
      ref={ref}
      class="segment-menu"
      data-testid="segment-menu"
      style={{ left: `${at.x - 56}px`, top: `${at.y - 52}px` }}
    >
      {SEGMENTS.map((g) => (
        <IconButton
          key={g.id}
          icon={g.icon}
          label={g.help}
          shortcut="M"
          testid={`seg-${g.id}`}
          pressed={m.seg === g.id}
          disabled={g.id === 'tangent' && !m.tangentOk}
          onClick={() => t.setSegment(g.id)}
        />
      ))}
    </div>
  );
}
