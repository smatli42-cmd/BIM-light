import { flag } from '../../flags.ts';
import { orderedStyles } from '@bim-light/core';
// Řez / pohled (fasáda) v pracovním okně místo půdorysu (pokyn uživatele 2026-11-27, jako 3D pohled):
// záhlaví okna s výběrem řezu, stylem a měřítkem (příkaz section.update), pod ním kresba z modelu.
import type { Section } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openSection } from '../../session/section-windows.ts';
import { activate } from '../../session/windows.ts';
import { Icon } from '../icons/Icon.tsx';
import { ScaleSelect } from '../ViewControls.tsx';
import { SectionCanvas } from './SectionCanvas.tsx';
import { useState } from 'preact/hooks';
import type { CardState } from './section-card.ts';
import type { SectionTracker } from './section-grips.ts';
import { ElementCard } from '../HoverCard.tsx';
import { CanvasOverlays } from '../Overlays.tsx';
import { TempFrame } from '../TempFrame.tsx';
import { SkippedNotice } from '../SkippedNotice.tsx';
import { PlanWindowTabs } from '../layout/WindowTabs.tsx';
import { SectionLevelActions } from './SectionLevelActions.tsx';

/** Tracker úchopu u kurzoru (jako tracker v půdorysu). */
function TrackerBox({ t }: { t: SectionTracker }) {
  return (
    <div
      class="tracker"
      data-testid="section-tracker"
      style={{ left: `${t.at.x + 28}px`, top: `${t.at.y + 24}px` }}
    >
      <div class="field on" data-testid={`section-tracker-${t.label}`}>
        <span>{t.label}</span> <b>{t.value}</b>
      </div>
    </div>
  );
}

/** Plocha okna řezu: kresba, rámeček dočasného skrytí, tracker, karta prvku. */
function SectionWorkspace(p: { s: Session; index: number; sec: Section; suffix: string }) {
  const { s, index, sec, suffix } = p;
  const [card, setCard] = useState<CardState>(null);
  const [tracker, setTracker] = useState<SectionTracker | null>(null);
  return (
    <main class="workspace">
      <span class="view-label" data-testid={`section-label${suffix}`}>
        {sec.kind === 'section' ? 'Řez' : 'Pohled'} · {sec.name} · 1:{sec.scale}
      </span>
      <SectionCanvas s={s} sectionId={sec.id} index={index} onCard={setCard} onTracker={setTracker} />
      <TempFrame s={s} viewId={sec.id} temp={sec.temporary} />
      <SkippedNotice s={s} target="section" id={sec.id} />
      {tracker && <TrackerBox t={tracker} />}
      {card && <ElementCard s={s} id={card.id} at={card.at} order={card.order} />}
      {!suffix && <CanvasOverlays session={s} surface={`section:${sec.id}`} />}
    </main>
  );
}

export function SectionWindowView(p: { s: Session; index: number; sec: Section; cls: string }) {
  const { s, index, sec } = p;
  const suffix = index === s.active ? '' : '-passive';
  const upd = (patch: Record<string, unknown>) => s.run('section.update', { sectionId: sec.id, ...patch });
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      {/* Revize rozhraní R2: záložky, sada a měřítko jsou v liště přes celé okno; záhlaví odpadá. */}
      {!flag('rozhrani-lista') && (
        <div class="window-head" onMouseDown={() => activate(s, index)}>
          <PlanWindowTabs s={s} index={index} />
          <span class="window-tab">
            <Icon name={sec.kind === 'section' ? 'section' : 'elevation'} size={16} />
            <select
              data-testid={`section-select${suffix}`}
              value={sec.id}
              onChange={(e) => openSection(s, e.currentTarget.value)}
            >
              {Object.values(s.model.sections).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </span>
          <select
            data-testid={`section-style${suffix}`}
            value={sec.styleId}
            onChange={(e) => upd({ styleId: e.currentTarget.value })}
          >
            {orderedStyles(s.model.display).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <SectionLevelActions s={s} sec={sec} suffix={suffix} />
          <span class="spacer" />
          <ScaleSelect
            value={sec.scale}
            onPick={(scale) => upd({ scale })}
            testid={`section-scale${suffix}`}
          />
        </div>
      )}
      <SectionWorkspace s={s} index={index} sec={sec} suffix={suffix} />
    </section>
  );
}
