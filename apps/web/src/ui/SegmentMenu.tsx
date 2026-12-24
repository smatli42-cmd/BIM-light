// Plovoucí nabídka druhu úseku řetězu stěn (koncepce rozhraní, část 2 I): po prvním kliku u bodu řetězu
// úsečka / tečný oblouk / oblouk bodem; bublina řekne, co se nakreslí. Klávesa M přepíná. Stejná nabídka
// u pasu kresleného čarou, řetězové čáry a šrafy mnohoúhelníkem (2D kresba). Uhýbá kurzoru (standard ručního kreslení 2.18).
import type { Vec2 } from '@bim-light/core';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { DODGE_GAP, dodgeCursor } from '../interaction/dodge.ts';
import { FootingTool } from '../interaction/tools/footing-tool.ts';
import { WallTool } from '../interaction/tools/wall-tool.ts';
import { DraftTool } from '../interaction/tools/draft/draft-tool.ts';
import { SEGMENTS } from '../interaction/tools/wall-segment.ts';
import type { Session } from '../session/session.ts';
import { IconButton } from './icons/Icon.tsx';

/** Ref volby u kotvy: po vykreslení ji posune na opačnou stranu kotvy než kurzor (interaction/dodge.ts). */
function useDodge(anchor: Vec2 | null, cursor: Vec2 | null, ahead: Vec2 | null) {
  const ref = useRef<HTMLDivElement>(null);
  // Poslední poloha volby a kotva, ke které patří (nový bod řetězu = nová kotva, stará poloha neplatí).
  const last = useRef<{ at: Vec2; anchor: Vec2; aimed: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent || !anchor) return void (last.current = null);
    const size = { x: el.offsetWidth, y: el.offsetHeight };
    const room = { x: parent.clientWidth, y: parent.clientHeight };
    const held = last.current;
    // Stát smí jen poloha zvolená podle směru (kurzor nebo předchozí úsek), ne výchozí bez směru.
    const same = held && held.aimed && held.anchor.x === anchor.x && held.anchor.y === anchor.y;
    // Nový bod řetězu: volba nejdřív za bod (k předchozímu úseku), kreslí se dál dopředu.
    const start = ahead ? dodgeCursor({ anchor, size, room, last: null, cursor: ahead }) : null;
    const p = dodgeCursor({ anchor, cursor, size, room, last: same ? held.at : start });
    const aimed = !!start || (!!cursor && Math.hypot(cursor.x - anchor.x, cursor.y - anchor.y) > DODGE_GAP);
    last.current = { at: p, anchor, aimed: !!same || aimed };
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
  });
  return ref;
}

/** Bod na obrazovce kousek před kotvou ve směru konce posledního úseku (model → obrazovka). */
function aheadOf(s: Session, at: Vec2, dir: number, atScreen: Vec2): Vec2 {
  const k = 1000;
  const p = s.viewport.toScreen({ x: at.x + Math.cos(dir) * k, y: at.y + Math.sin(dir) * k });
  const l = Math.hypot(p.x - atScreen.x, p.y - atScreen.y) || 1;
  return { x: atScreen.x + ((p.x - atScreen.x) / l) * 80, y: atScreen.y + ((p.y - atScreen.y) / l) * 80 };
}

export function SegmentMenu({ s }: { s: Session }) {
  const tool = s.tool;
  const drawsChain = tool instanceof WallTool || tool instanceof DraftTool || tool instanceof FootingTool;
  const t = drawsChain ? tool : null;
  const m = t?.segmentMenu() ?? null;
  const at = m ? s.viewport.toScreen(m.at) : null;
  const ahead = m && at && m.dir !== null ? aheadOf(s, m.at, m.dir, at) : null;
  const ref = useDodge(at, s.cursor.inside ? s.cursor.screen : null, ahead);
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
