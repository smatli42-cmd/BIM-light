// Info box nástroje Skrýt čáru (docs/STAV-skryt-caru.md): kolik z čáry zmizí a seznam skrytých čar výkresu.
import type { LineExtent } from '@bim-light/core';
import { hideLineState } from '../../session/hide-line.ts';
import type { Session } from '../../session/session.ts';
import { activeViewId } from '../../session/temporary.ts';
import { HiddenLinesList } from '../HiddenLines.tsx';
import { Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';

const EXTENTS: [LineExtent, string][] = [
  ['line', 'celá čára'],
  ['crossings', 'kus mezi průsečíky (Shift)'],
  ['points', 'kus mezi dvěma body'],
];

export function HideLineInfo({ s }: { s: Session }) {
  const st = hideLineState(s);
  const pick = (v: string) => {
    st.extent = v as LineExtent;
    // Rozdělaný úsek patří k předchozí volbě.
    s.tool.escape();
    s.changed();
  };
  return (
    <Section
      title="Skrýt čáru"
      info="Čára zmizí jen z tohoto výkresu – na obrazovce, na listu i v PDF. Model, výkazy, plochy ani ostatní výkresy se nezmění. Skryté čáry jsou při nástroji vidět čárkovaně a kliknutím se vrátí."
      testid="hide-line-info"
    >
      <Select label="Skrýt" testid="hide-line-extent" value={st.extent} options={EXTENTS} on={pick} />
      <p class="muted" data-testid="hide-line-hint">
        {s.tool.hint()}
      </p>
      <HiddenLinesList s={s} viewId={activeViewId(s)} />
    </Section>
  );
}
