// Okno Situace (navrh-situace S1, maketa SA1): pohled shora, sever nahoře; štítek vlevo nahoře, severka vpravo.
import { northAngle, planFrame, planOf, viewBackdrops, type View } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { Toasts } from '../Overlays.tsx';
import type { SectionTrackerState } from '../section/SectionCanvas.tsx';
import { TrackerBox } from '../section/SectionWindowView.tsx';
import { SavedFrame, SavedTag } from '../SavedFrame.tsx';
import { framedView } from '../../session/saved-window.ts';
import { SkippedNotice } from '../SkippedNotice.tsx';
import { NetworkPopover, NetworkWarning } from './NetworkNotes.tsx';
import { PlotTable } from './plot-table.tsx';
import { SiteCanvas } from './SiteCanvas.tsx';
import '../../styles/site.css';

/** Severka: šipka k severu v kroužku, nad ním S; `turn` = natočení pohledu od severu (rad). */
export const NorthArrow = ({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${(-turn * 180) / Math.PI})`} class="sp-north">
    <circle r="16" />
    <path d="M0-12 7 10 0 5-7 10z" />
    <text y="-21">S</text>
  </g>
);

export function SiteWindowView(p: { s: Session; index: number; v: View; cls: string }) {
  const { s, index, v } = p;
  const [tracker, setTracker] = useState<SectionTrackerState | null>(null);
  const suffix = index === s.active ? '' : '-passive';
  const empty = !viewBackdrops(s.model, v).some((b) => b.visible);
  const turn = northAngle(planFrame(s.model.project.georef, planOf(v)));
  const saved = framedView(s, { kind: 'site', id: v.id });
  const table = siteUi(s).tableOf === v.id;
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <main class={`workspace${table ? ' sp-split' : ''}`}>
        <span class="view-label" data-testid={`site-label${suffix}`}>
          {v.name} · {table ? 'Pozemky' : `1 : ${v.scale}`}
          <SavedTag s={s} index={index} saved={saved} />
        </span>
        <SavedFrame saved={saved} />
        <SiteCanvas s={s} viewId={v.id} index={index} onTracker={setTracker} />
        <svg
          class="sp-corner"
          width="60"
          height="70"
          aria-label={turn ? 'Severka' : 'Sever je nahoře'}
          role="img"
        >
          <NorthArrow x={30} y={turn ? 35 : 46} turn={turn} />
        </svg>
        <SkippedNotice s={s} target="view" id={v.id} />
        {empty && (
          <p class="sp-empty" data-testid="site-empty">
            Situace je zatím bez podkladů. Parcely a letecký snímek přidáš v info boxu: Podklady › Přidat.
          </p>
        )}
        {tracker && <TrackerBox t={tracker} />}
        <NetworkPopover s={s} v={v} />
        <NetworkWarning s={s} v={v} />
        {table && <PlotTable s={s} v={v} />}
        {!suffix && !is3DFocused(s) && <Toasts s={s} />}
      </main>
    </section>
  );
}
