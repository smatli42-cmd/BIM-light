// Info box nástroje Trám → Umístění (požadavek uživatele 2026-11-28): metoda umístění (výchozí podle role)
// a její parametry – zarovnání pozednice na zdi, vršek sloupku výškou / k prvku, úhel a výška napojení pásku na sloupek od podlahy,
// vaznice pod krokvemi. Změna metody nástroj znovu vytvoří (rozpracovaný klik se zruší).
// K3: rovina zadání = okno, ve kterém se kreslí – metody, které v okně nejdou, jsou zašedlé s vysvětlením;
// v řezu průřez kliknutím (délka a poloha vůči rovině řezu).
import { CROSS_PLACES, WALL_PLATE_ALIGNS, type CrossPlace, type WallPlateAlign } from '@bim-light/core';
import { beamDefaults } from '../../session/beam-defaults.ts';
import {
  BEAM_METHOD_LIST,
  BEAM_METHODS,
  beamMethod,
  beamPlaceDefaults,
  beamPlane,
  methodAllowed,
  type BeamMethod,
} from '../../session/beam-place-defaults.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';
import { BraceSketch } from '../beam-schema/BraceSketch.tsx';
import { FOOT_INFO, FOOT_LABEL } from './BeamMemberInfo.tsx';

const PLANE_NAME = { plan: 'půdorys', section: 'okno řezu', '3d': '3D okno' } as const;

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
        Úhel pásku od vodorovné (°)
        <NumberInput
          testid="beam-brace-angle"
          value={d.braceAngle}
          onSet={(v) => set(() => (d.braceAngle = v))}
        />
      </label>
      <label title={FOOT_INFO}>
        {FOOT_LABEL}
        <NumberInput
          testid="beam-brace-foot"
          value={d.braceFootHeight}
          onSet={(v) => set(() => (d.braceFootHeight = v))}
        />
      </label>
      <BraceSketch angle={d.braceAngle} footHeight={d.braceFootHeight} testid="beam-brace-sketch" />
    </>
  );
}

const CROSS_PLACE: Record<CrossPlace, string> = {
  center: 'na střed roviny řezu',
  front: 'před rovinou řezu',
  back: 'za rovinou řezu (do pohledu)',
};

function CrossParams({ s }: { s: Session }) {
  const d = beamPlaceDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <label>
        Délka kolmo k řezu (mm)
        <NumberInput
          testid="beam-cross-length"
          value={d.crossLength}
          onSet={(v) => set(() => (d.crossLength = v))}
        />
      </label>
      <Select
        label="Poloha vůči řezu"
        testid="beam-cross-place"
        value={d.crossPlace}
        options={CROSS_PLACES.map((p) => [p, CROSS_PLACE[p]])}
        on={(v) => set(() => (d.crossPlace = v as CrossPlace))}
      />
    </>
  );
}

function Params({ s, m }: { s: Session; m: BeamMethod }) {
  const d = beamPlaceDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  if (m === 'cross') return <CrossParams s={s} />;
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
  if (m === 'line')
    return (
      <p class="muted">
        Konec přichycený na líc nebo osu jiného trámu či desky se k němu připojí (posun prvku ho protáhne).
      </p>
    );
  return null;
}

/** Metoda: volby, které v tomto okně nejdou, zašedlé s vysvětlením (title i text volby). */
function MethodSelect({ s }: { s: Session }) {
  const d = beamPlaceDefaults(s);
  const plane = beamPlane(s);
  const m = beamMethod(s);
  return (
    <label>
      Metoda ({PLANE_NAME[plane]})
      <select
        data-testid="beam-method"
        value={d.method && methodAllowed(d.method, plane) ? d.method : ''}
        onChange={(e) => {
          d.method = (e.currentTarget.value || null) as BeamMethod | null;
          s.setTool('beam');
        }}
      >
        <option value="">podle role ({BEAM_METHODS[m].name})</option>
        {BEAM_METHOD_LIST.map((k) => {
          const ok = methodAllowed(k, plane);
          return (
            <option key={k} value={k} disabled={!ok} title={ok ? '' : BEAM_METHODS[k].why}>
              {ok ? BEAM_METHODS[k].name : `${BEAM_METHODS[k].name} – ${BEAM_METHODS[k].why}`}
            </option>
          );
        })}
      </select>
    </label>
  );
}

export function BeamPlaceSection({ s }: { s: Session }) {
  const m = beamMethod(s);
  return (
    <Section
      title="Umístění"
      info="Rovina zadání = okno, ve kterém kreslíš. Půdorys: pozednice na zeď, sloupek bodem, pásek mezi sloupkem a vaznicí, párová kleština, výměna mezi krokvemi, krokev do střechy, dva body s výškami. Okno řezu: tažení v rovině řezu, průřez kliknutím (vaznice kolmo k řezu), pásek klikem na sloupek a vaznici. 3D okno: všechny metody klikem na prvky – pozednice na zeď, sloupek, pásek, párová kleština, výměna, krokev do střechy. Překryté prvky: Tab vybere další pod kurzorem."
      testid="beam-place"
    >
      <MethodSelect s={s} />
      <Params s={s} m={m} />
    </Section>
  );
}
