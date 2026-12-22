// Zakončení konců vybraného trámu (hlášení uživatele 2026-11-28; tesařské řezy): u začátku i konce
// kolmo k ose, svisle, vodorovně, pod úhlem (°) nebo oříznout k trámu / desce poblíž konce. Příkaz
// beam.update startCut / endCut; délka řeziva v info boxu se přepočítá.
import {
  BEAM_END_CUT_NAMES,
  BEAM_END_CUTS,
  beamCutLength,
  type Beam,
  type BeamEndCut,
  type BeamEndCutKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { mm, Row, Select } from './beam-fields.tsx';
import { cutCandidates, pickCut } from './beam-cuts.ts';
import { Section } from './Section.tsx';

function EndCut({ s, b, end }: { s: Session; b: Beam; end: 'start' | 'end' }) {
  const cut: BeamEndCut = (end === 'start' ? b.startCut : b.endCut) ?? { kind: 'square' };
  const key = end === 'start' ? 'startCut' : 'endCut';
  const set = (c: BeamEndCut) => s.run('beam.update', { beamIds: [b.id], [key]: c });
  const opts = cutCandidates(s.model, b, end);
  const pick = (kind: BeamEndCutKind) => pickCut(s, b, kind, opts, set);
  return (
    <>
      <Select
        label={end === 'start' ? 'Začátek' : 'Konec'}
        testid={`beam-${end}-cut`}
        value={cut.kind}
        options={BEAM_END_CUTS.filter((k) => k !== 'miter' || cut.kind === 'miter').map((k) => [
          k,
          BEAM_END_CUT_NAMES[k],
        ])}
        on={(k) => pick(k as BeamEndCutKind)}
      />
      {cut.kind === 'angle' && (
        <label>
          Úhel od kolmého řezu (°)
          <NumberInput
            testid={`beam-${end}-angle`}
            value={cut.angle}
            onSet={(angle) => set({ kind: 'angle', angle })}
          />
        </label>
      )}
      {cut.kind === 'element' && (
        <Select
          label="K prvku"
          testid={`beam-${end}-element`}
          value={cut.elementId}
          options={opts}
          on={(elementId) => set({ kind: 'element', elementId })}
        />
      )}
    </>
  );
}

export function BeamEndsSection({ s, b }: { s: Session; b: Beam }) {
  return (
    <Section
      title="Zakončení"
      info="Tesařský řez konce: kolmo, svisle, vodorovně, pod úhlem, k líci trámu / desky, podle střechy (okap, štít, hřeben, nároží), k rovině střechy. Vazby k prvku a ke střeše konec sleduje; Spojit prvky (E) = dva kliky."
      testid="beam-ends"
    >
      <EndCut s={s} b={b} end="start" />
      <EndCut s={s} b={b} end="end" />
      <button
        data-testid="beam-cut-roof"
        onClick={() => s.run('beam.cutToRoof', { beamIds: s.selection.beams })}
      >
        Zakončit podle střechy
      </button>
      <Row label="Délka řeziva" value={`${mm(beamCutLength(s.model, b))} mm`} testid="beam-cut-length" />
    </Section>
  );
}
