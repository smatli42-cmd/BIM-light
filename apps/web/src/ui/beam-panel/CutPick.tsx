// Zakončení konce trámu (maketa panelu trámů, pravidlo 6, okno A5): dlaždice s obrázkem řezu, klik otevře
// nabídku osmi zakončení vedle panelu. Úhel a „K prvku“ jsou pod ní. Příkaz beam.update startCut / endCut.
import {
  BEAM_END_CUT_NAMES,
  BEAM_END_CUTS,
  type Beam,
  type BeamEndCut,
  type BeamEndCutKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { Pick, Row, Stack } from '../field-picture/parts.tsx';
import { cutCandidates, pickCut } from '../infobox/beam-cuts.ts';
import { Popover } from '../kit/Popover.tsx';
import { cutTile } from './dia-cuts.ts';
import { svgHtml } from '../kit/svg-html.ts';

const Tile = ({ kind }: { kind: BeamEndCutKind }) => (
  <span class="bmp-thumb" dangerouslySetInnerHTML={svgHtml(cutTile(kind))} />
);

function CutMenu(p: {
  title: string;
  testid: string;
  value: BeamEndCutKind;
  onPick: (k: BeamEndCutKind) => void;
}) {
  return (
    <Popover
      class="fp-pick tall"
      testid={p.testid}
      card
      beside=".fp-aside"
      panelClass="bmp-menu bmp-cuts"
      button={
        <>
          <Tile kind={p.value} />
          <span>{BEAM_END_CUT_NAMES[p.value]}</span>
        </>
      }
    >
      {(close) => (
        <>
          <h5>{p.title}</h5>
          {BEAM_END_CUTS.map((k) => (
            <button
              key={k}
              type="button"
              class="bmp-cut"
              aria-pressed={k === p.value}
              data-testid={`${p.testid}-${k}`}
              title={k === 'miter' ? 'Pokos dvou trámů v rohu dělá nástroj Spojit prvky (E)' : undefined}
              onClick={() => (close(), p.onPick(k))}
            >
              <Tile kind={k} />
              <span>{BEAM_END_CUT_NAMES[k]}</span>
            </button>
          ))}
        </>
      )}
    </Popover>
  );
}

export function EndCutFields({ s, b, end }: { s: Session; b: Beam; end: 'start' | 'end' }) {
  const cut: BeamEndCut = (end === 'start' ? b.startCut : b.endCut) ?? { kind: 'square' };
  const set = (c: BeamEndCut) =>
    s.run('beam.update', { beamIds: [b.id], [end === 'start' ? 'startCut' : 'endCut']: c });
  const options = cutCandidates(s.model, b, end);
  const at = { k: end === 'start' ? 'cutA' : 'cutB', v: 'side' };
  const [label, of] = end === 'start' ? ['Začátek A', 'začátku A'] : ['Konec B', 'konce B'];
  return (
    <>
      <Stack label={label} {...at}>
        <CutMenu
          title={`Zakončení ${of}`}
          testid={`beam-${end}-cut`}
          value={cut.kind}
          onPick={(k) => k !== cut.kind && pickCut(s, b, k, options, set)}
        />
      </Stack>
      {cut.kind === 'angle' && (
        <Row label="Úhel od kolmého řezu" {...at}>
          <NumField
            testid={`beam-${end}-angle`}
            unit="°"
            value={cut.angle}
            onSet={(angle) => set({ kind: 'angle', angle })}
          />
        </Row>
      )}
      {cut.kind === 'element' && (
        <Row label="K prvku" {...at}>
          <Pick
            testid={`beam-${end}-element`}
            value={cut.elementId}
            options={options}
            onPick={(elementId) => set({ kind: 'element', elementId })}
          />
        </Row>
      )}
    </>
  );
}
