// Okno Situace (navrh-situace S1, maketa SA1): pohled shora, sever nahoře; štítek vlevo nahoře, severka vpravo.
import { viewBackdrops, type View } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { SkippedNotice } from '../SkippedNotice.tsx';
import { SiteCanvas } from './SiteCanvas.tsx';
import '../../styles/site.css';

/** Severka: šipka k severu v kroužku, nad ním S. */
export const NorthArrow = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} class="sp-north">
    <circle r="16" />
    <path d="M0-12 7 10 0 5-7 10z" />
    <text y="-21">S</text>
  </g>
);

export function SiteWindowView(p: { s: Session; index: number; v: View; cls: string }) {
  const { s, index, v } = p;
  const suffix = index === s.active ? '' : '-passive';
  const empty = !viewBackdrops(s.model, v).some((b) => b.visible);
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <main class="workspace">
        <span class="view-label" data-testid={`site-label${suffix}`}>
          {v.name} · 1 : {v.scale}
        </span>
        <SiteCanvas s={s} viewId={v.id} index={index} />
        <svg class="sp-corner" width="60" height="70" aria-label="Sever je nahoře" role="img">
          <NorthArrow x={30} y={46} />
        </svg>
        <SkippedNotice s={s} target="view" id={v.id} />
        {empty && (
          <p class="sp-empty" data-testid="site-empty">
            Situace je zatím bez podkladů. Parcely a letecký snímek přidáš v info boxu: Podklady › Přidat.
          </p>
        )}
      </main>
    </section>
  );
}
