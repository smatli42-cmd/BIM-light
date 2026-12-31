// Řez / pohled (fasáda) v pracovním okně místo půdorysu (pokyn uživatele 2026-11-27, jako 3D pohled):
// kresba z modelu; výběr řezu a měřítko jsou v liště záložek přes celé okno (revize rozhraní R2).
import type { Section } from '@bim-light/core';
import { stackedFocus } from '../../session/ceiling-view.ts';
import type { Session } from '../../session/session.ts';
import { SectionCanvas, type SectionTrackerState } from './SectionCanvas.tsx';
import { useState } from 'preact/hooks';
import type { CardState } from './section-card.ts';
import { ElementCard } from '../HoverCard.tsx';
import { CanvasOverlays } from '../Overlays.tsx';
import { SavedFrame, SavedTag } from '../SavedFrame.tsx';
import { framedView } from '../../session/saved-window.ts';
import { TempFrame } from '../TempFrame.tsx';
import { HiddenLinesNotice } from '../HiddenLines.tsx';
import { SkippedNotice } from '../SkippedNotice.tsx';

/** Tracker u kurzoru (stejná pole jako v půdorysu); má ho i okno situace. */
export function TrackerBox({ t }: { t: SectionTrackerState }) {
  return (
    <div
      class="tracker"
      data-testid="section-tracker"
      style={{ left: `${t.at.x + 28}px`, top: `${t.at.y + 24}px` }}
    >
      {t.fields.map((f) => (
        <div key={f.label} class={f.active ? 'field on' : 'field'} data-testid={`section-tracker-${f.label}`}>
          <span>{f.label}</span> <b>{f.value}</b>
        </div>
      ))}
    </div>
  );
}

/** Plocha okna řezu: kresba, rámeček dočasného skrytí, tracker, karta prvku. */
function SectionWorkspace(p: { s: Session; index: number; sec: Section; suffix: string }) {
  const { s, index, sec, suffix } = p;
  const [card, setCard] = useState<CardState>(null);
  const [tracker, setTracker] = useState<SectionTrackerState | null>(null);
  const saved = framedView(s, { kind: 'section', id: sec.id });
  return (
    <main class="workspace">
      <span class="view-label" data-testid={`section-label${suffix}`}>
        {stackedFocus(s, index, sec.id)
          ? `${sec.name}, horní část`
          : `${sec.kind === 'section' ? 'Řez' : 'Pohled'} · ${sec.name} · 1:${sec.scale}`}
        <SavedTag s={s} index={index} saved={saved} />
      </span>
      <SavedFrame saved={saved} />
      <SectionCanvas s={s} sectionId={sec.id} index={index} onCard={setCard} onTracker={setTracker} />
      <TempFrame s={s} viewId={sec.id} temp={sec.temporary} />
      <SkippedNotice s={s} target="section" id={sec.id} />
      <HiddenLinesNotice s={s} viewId={sec.id} />
      {tracker && <TrackerBox t={tracker} />}
      {card && <ElementCard s={s} id={card.id} at={card.at} order={card.order} />}
      {!suffix && <CanvasOverlays session={s} surface={`section:${sec.id}`} />}
    </main>
  );
}

export function SectionWindowView(p: { s: Session; index: number; sec: Section; cls: string }) {
  const { s, index, sec } = p;
  const suffix = index === s.active ? '' : '-passive';
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <SectionWorkspace s={s} index={index} sec={sec} suffix={suffix} />
    </section>
  );
}
