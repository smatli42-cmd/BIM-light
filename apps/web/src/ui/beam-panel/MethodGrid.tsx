// Umístění nového trámu (maketa panelu trámů, pravidlo 10): metoda jako dlaždice 3 × 3 („Podle prvku“ se mění
// s prvkem), pod ní věta, co se kliká, a parametry metody; volby se dvěma a třemi možnostmi mají obrázek.
import { beamDefaults } from '../../session/beam-defaults.ts';
import {
  BEAM_METHOD_LIST,
  BEAM_METHODS,
  beamMethod,
  beamPlaceDefaults,
  beamPlane,
  methodAllowed,
  roleMethod,
  type BeamMethod,
} from '../../session/beam-place-defaults.ts';
import type { Session } from '../../session/session.ts';
import { MethodParams } from './MethodParams.tsx';
import { METHOD_TEXT, PLANE_TEXT } from './texts.ts';

const MethodIcon = ({ m }: { m: BeamMethod }) => (
  <svg class="bmp-mic" viewBox="0 0 20 20" aria-hidden="true">
    <path d={METHOD_TEXT[m].icon} />
  </svg>
);

function MethodTile(p: {
  id: string;
  m: BeamMethod;
  label: string;
  title: string;
  /** Proč v tomto okně nejde; '' = jde. */
  why: string;
  on: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      class={`bmp-method${p.why ? ' off' : ''}`}
      aria-pressed={p.on}
      aria-disabled={!!p.why}
      title={p.why ? `${p.title} – ${p.why}` : p.title}
      data-testid={`beam-method-${p.id}`}
      data-hint-title={p.title}
      data-hint={p.why ? `Tady nejde: ${p.why}.` : METHOD_TEXT[p.m].how}
      onClick={() => !p.why && p.onPick()}
    >
      <MethodIcon m={p.m} />
      <span>{p.label}</span>
    </button>
  );
}

export function MethodGrid({ s }: { s: Session }) {
  const d = beamPlaceDefaults(s);
  const plane = beamPlane(s);
  const byRole = roleMethod(beamDefaults(s).role, plane);
  const chosen = d.method && methodAllowed(d.method, plane) ? d.method : null;
  // Změna metody nástroj znovu vytvoří – rozpracovaný klik se zruší (jako dnes).
  const pick = (m: BeamMethod | null) => {
    d.method = m;
    s.setTool('beam');
  };
  const m = beamMethod(s);
  const name = METHOD_TEXT[m].name;
  return (
    <>
      <div class="bmp-methods" data-testid="beam-method">
        <MethodTile
          id="auto"
          m={byRole}
          label="Podle prvku"
          title="Podle prvku"
          why=""
          on={!chosen}
          onPick={() => pick(null)}
        />
        {BEAM_METHOD_LIST.map((k) => (
          <MethodTile
            key={k}
            id={k}
            m={k}
            label={METHOD_TEXT[k].tile}
            title={METHOD_TEXT[k].name}
            why={methodAllowed(k, plane) ? '' : BEAM_METHODS[k].why}
            on={k === chosen}
            onPick={() => pick(k)}
          />
        ))}
      </div>
      <p class="fp-note" data-testid="beam-method-how" title={`Kreslí se v okně: ${PLANE_TEXT[plane]}`}>
        <b>{chosen ? name : 'Podle prvku'}</b>
        {chosen ? '. ' : ` = ${name.toLowerCase()}. `}
        {METHOD_TEXT[m].how}
      </p>
      <MethodParams s={s} m={m} />
    </>
  );
}
