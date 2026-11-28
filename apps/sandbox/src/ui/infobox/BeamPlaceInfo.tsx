// Info box nástroje Trám → Umístění (požadavek uživatele 2026-11-28): metoda umístění (výchozí podle role)
// a její parametry – zarovnání pozednice na zdi, vršek sloupku výškou / k prvku, úhel a rameno pásku,
// vaznice pod krokvemi. Změna metody nástroj znovu vytvoří (rozpracovaný klik se zruší).
import { WALL_PLATE_ALIGNS, type WallPlateAlign } from '@bim-light/core';
import { beamDefaults } from '../../session/beam-defaults.ts';
import {
  BEAM_METHOD_NAMES,
  beamMethod,
  beamPlaceDefaults,
  type BeamMethod,
} from '../../session/beam-place-defaults.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';

const ALIGN: Record<WallPlateAlign, string> = {
  outer: 'k vnějšímu líci zdi',
  inner: 'k vnitřnímu líci zdi',
  center: 'na střed zdi',
};

function BraceParams({ s }: { s: Session }) {
  const d = beamPlaceDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <label>
        Úhel pásku (°)
        <NumberInput
          testid="beam-brace-angle"
          value={d.braceAngle}
          onSet={(v) => set(() => (d.braceAngle = v))}
        />
      </label>
      <label>
        Rameno na vaznici od osy sloupku (mm)
        <NumberInput testid="beam-brace-arm" value={d.braceArm} onSet={(v) => set(() => (d.braceArm = v))} />
      </label>
    </>
  );
}

function Params({ s, m }: { s: Session; m: BeamMethod }) {
  const d = beamPlaceDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  if (m === 'wall')
    return (
      <Select
        label="Poloha na zdi"
        testid="beam-wall-align"
        value={d.wallAlign}
        options={WALL_PLATE_ALIGNS.map((a) => [a, ALIGN[a]])}
        on={(v) => set(() => (d.wallAlign = v as WallPlateAlign))}
      />
    );
  if (m === 'post')
    return (
      <Select
        label="Vršek sloupku"
        testid="beam-post-top"
        value={d.postTop}
        options={[
          ['element', 'připojit k prvku (druhý klik na vaznici)'],
          ['height', 'výška = Výška konce nad podlažím'],
        ]}
        on={(v) => set(() => (d.postTop = v as 'height' | 'element'))}
      />
    );
  if (m === 'brace') return <BraceParams s={s} />;
  if (m === 'line' && beamDefaults(s).role === 'purlin')
    return (
      <label class="check">
        <input
          type="checkbox"
          data-testid="beam-under-roof"
          checked={d.underRoof}
          onChange={(e) => set(() => (d.underRoof = e.currentTarget.checked))}
        />
        Horní líc pod krokvemi (výška ze střechy)
      </label>
    );
  if (m === 'collar') return <p class="muted">Výška osy kleštin = Výška začátku nad podlažím.</p>;
  return null;
}

export function BeamPlaceSection({ s }: { s: Session }) {
  const m = beamMethod(s);
  const d = beamPlaceDefaults(s);
  return (
    <Section
      title="Umístění"
      info="Jak trám vložit v půdorysu: pozednice na zeď, sloupek bodem, pásek mezi sloupkem a vaznicí, párová kleština mezi krokvemi, krokev do roviny střechy, nebo dva body s výškami."
      testid="beam-place"
    >
      <Select
        label="Metoda"
        testid="beam-method"
        value={d.method ?? ''}
        options={[['', `podle role (${BEAM_METHOD_NAMES[m]})`], ...Object.entries(BEAM_METHOD_NAMES)]}
        on={(v) => ((d.method = (v || null) as BeamMethod | null), s.setTool('beam'))}
      />
      <Params s={s} m={m} />
    </Section>
  );
}
