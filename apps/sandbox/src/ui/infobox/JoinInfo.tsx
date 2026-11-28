// Info box nástroje Spojit prvky (E): způsob spojení dvou trámů a stručný postup.
import { joinHint, joinState, type JoinMode } from '../../interaction/join.ts';
import type { Session } from '../../session/session.ts';
import { Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';

const MODES: [JoinMode, string][] = [
  ['auto', 'automaticky (roh u konců, jinak k líci)'],
  ['miter', 'do rohu – pokos'],
  ['butt', 'do rohu – tupě (druhý prochází)'],
  ['trim', 'první k líci druhého'],
];

export function JoinInfo({ s }: { s: Session }) {
  const st = joinState(s);
  return (
    <Section
      title="Spojit prvky"
      info="Klik na trám a na druhý prvek. Deska = k jejímu líci, střecha = k rovině střechy. Předem vybrané trámy (2 a víc) se oříznou k jednomu cíli. Vazba trvá – konec sleduje druhý prvek."
      testid="join-info"
    >
      <Select
        label="Dva trámy"
        testid="join-mode"
        value={st.mode}
        options={MODES}
        on={(v) => ((st.mode = v as JoinMode), s.changed())}
      />
      <p class="muted" data-testid="join-hint">
        {joinHint(s)}
      </p>
    </Section>
  );
}
