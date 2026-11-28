// Zakončení konců vybraného trámu (hlášení uživatele 2026-11-28; tesařské řezy): u začátku i konce
// kolmo k ose, svisle, vodorovně, pod úhlem (°) nebo oříznout k trámu / desce poblíž konce. Příkaz
// beam.update startCut / endCut; délka řeziva v info boxu se přepočítá.
import {
  allBeams,
  allRoofs,
  pointInPolygon,
  allSlabs,
  BEAM_END_CUT_NAMES,
  BEAM_END_CUTS,
  BEAM_ROLE_NAMES,
  beamCutLength,
  type Beam,
  type BeamEndCut,
  type BeamEndCutKind,
  type Model,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { mm, Row, Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';

const NEAR = 2500;

/** Trámy a desky poblíž konce (kandidáti pro „oříznout k prvku“). */
function candidates(m: Model, b: Beam, end: 'start' | 'end'): [string, string][] {
  const p = b[end];
  // Vzdálenost konce k ose trámu (nejbližší bod úsečky) – nejbližší trám je první volba.
  const d = (q: Beam) => {
    const v = { x: q.end.x - q.start.x, y: q.end.y - q.start.y, z: q.end.z - q.start.z };
    const w = { x: p.x - q.start.x, y: p.y - q.start.y, z: p.z - q.start.z };
    const l2 = v.x * v.x + v.y * v.y + v.z * v.z || 1;
    const t = Math.max(0, Math.min(1, (w.x * v.x + w.y * v.y + w.z * v.z) / l2));
    return Math.hypot(w.x - v.x * t, w.y - v.y * t, w.z - v.z * t);
  };
  const beams = allBeams(m)
    .filter((q) => q.id !== b.id && q.storeyId === b.storeyId && d(q) < NEAR)
    .sort((x, y) => d(x) - d(y))
    .map((q): [string, string] => [q.id, `${BEAM_ROLE_NAMES[q.role]} ${m.beamTypes[q.typeId]?.name ?? ''}`]);
  const slabs = allSlabs(m)
    .filter((s) => s.storeyId === b.storeyId)
    .map((s): [string, string] => [s.id, `Deska ${m.slabTypes[s.typeId]?.name ?? ''}`]);
  return [...beams, ...slabs];
}

/** Střecha podlaží trámu nad jeho středem (nebo první na podlaží). */
function roofOver(m: Model, b: Beam): string | null {
  const mid = { x: (b.start.x + b.end.x) / 2, y: (b.start.y + b.end.y) / 2 };
  const roofs = allRoofs(m).filter((r) => r.storeyId === b.storeyId);
  return (roofs.find((r) => pointInPolygon(mid, r.outline)) ?? roofs[0])?.id ?? null;
}

/** Volba druhu zakončení: doplní úhel, střechu nad trámem nebo nejbližší prvek. */
function pickCut(
  s: Session,
  b: Beam,
  kind: BeamEndCutKind,
  opts: readonly [string, string][],
  set: (c: BeamEndCut) => void,
) {
  if (kind === 'angle') return set({ kind, angle: 30 });
  if (kind === 'roof' || kind === 'roofPlane') {
    const roofId = roofOver(s.model, b);
    if (roofId) return set({ kind, roofId });
    return s.toast('Nad trámem není střecha.', 'bad');
  }
  if (kind === 'miter') return s.toast('Pokos se dělá nástrojem Spojit prvky (E).', 'bad');
  if (kind !== 'element') return set({ kind });
  const first = opts[0];
  if (first) set({ kind, elementId: first[0] });
  else s.toast('U konce není žádný trám ani deska.', 'bad');
}

function EndCut({ s, b, end }: { s: Session; b: Beam; end: 'start' | 'end' }) {
  const cut: BeamEndCut = (end === 'start' ? b.startCut : b.endCut) ?? { kind: 'square' };
  const key = end === 'start' ? 'startCut' : 'endCut';
  const set = (c: BeamEndCut) => s.run('beam.update', { beamIds: [b.id], [key]: c });
  const opts = candidates(s.model, b, end);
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
