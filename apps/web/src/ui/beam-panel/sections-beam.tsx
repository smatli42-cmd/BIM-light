// Sekce panelu vybraných trámů (maketa panelu trámů, varianta A): Prvek a průřez, Zakončení, Délka a výšky,
// Zarovnání a natočení. Každé pole nese klíč míry a pohled obrázku; změny jsou dnešní příkazy beam.*.
import {
  beamCutLength,
  beamLength,
  beamPosition,
  beamSlope,
  type Beam,
  type BeamPoint,
  type Status,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { dec1, mm } from '../field-picture/drawing.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { Btn, LinkBtn, Pick, Row, Stack, Sub, Value } from '../field-picture/parts.tsx';
import { typeOptions } from '../infobox/beam-fields.tsx';
import { STATUS_LABELS } from '../infobox/NewStatus.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { AxisPick } from './AxisPick.tsx';
import { common } from './beam-view.ts';
import { EndCutFields } from './CutPick.tsx';
import type { SectionInput } from './dia-section.ts';
import { RolePick } from './RoleGrid.tsx';
import { H_TEXT, V_TEXT } from './texts.ts';

export type Update = (p: Record<string, unknown>) => void;
const MIXED = '— různé —';

export function TypeSection({ s, beams, update }: { s: Session; beams: Beam[]; update: Update }) {
  const [role, typeId, status] = [
    common(beams.map((b) => b.role)),
    common(beams.map((b) => b.typeId)),
    common(beams.map((b) => b.status)),
  ];
  const one = beams.length === 1 ? beams[0] : undefined;
  const position = one ? beamPosition(s.model, one.id) : 0;
  return (
    <>
      <Row label="Prvek" k="role" v="axo" box>
        <RolePick value={role} onPick={(r) => r !== role && update({ role: r })} />
      </Row>
      <Row label="Typ" k="b h" v="sec">
        <Pick
          testid="beam-type"
          value={typeId ?? ''}
          mixed={typeId === null}
          options={typeOptions(s.model)}
          onPick={(v) => update({ typeId: v })}
        />
      </Row>
      <Row label="Stav" k="status">
        <Pick
          testid="beam-status"
          value={status ?? ''}
          mixed={status === null}
          options={STATUS_LABELS as [Status, string][]}
          onPick={(v) => update({ status: v })}
        />
      </Row>
      {position > 0 && (
        <Value label="Pozice v kusovníku krovu" k="pos" testid="beam-position">
          {position}
        </Value>
      )}
      <LinkBtn testid="beam-types" icon="annotation" onClick={() => openTypeEditor(s, beams[0]?.typeId)}>
        Upravit typ v editoru typů…
      </LinkBtn>
    </>
  );
}

export function CutsSection({ s, b }: { s: Session; b: Beam }) {
  return (
    <>
      <EndCutFields s={s} b={b} end="start" />
      <EndCutFields s={s} b={b} end="end" />
      <Value label="Délka řeziva" k="cut" v="side" testid="beam-cut-length">
        {mm(beamCutLength(s.model, b))} mm
      </Value>
      <Btn
        testid="beam-cut-roof"
        kind="wide"
        k="roofCut"
        v="side"
        onClick={() => s.run('beam.cutToRoof', { beamIds: [b.id] })}
      >
        Zakončit podle střechy
      </Btn>
    </>
  );
}

/** Souřadnice konce v půdorysu. */
function PlanPoint(p: { label: string; id: 'start' | 'end'; k: string; at: BeamPoint; update: Update }) {
  const set = (q: Partial<BeamPoint>) => p.update({ [p.id]: { ...p.at, ...q } });
  return (
    <Stack label={p.label} strong k={p.k} v="side">
      <div class="fp-xy">
        <label>
          <span>X</span>
          <NumField testid={`beam-${p.id}-x`} value={p.at.x} onSet={(x) => set({ x })} />
        </label>
        <label>
          <span>Y</span>
          <NumField testid={`beam-${p.id}-y`} value={p.at.y} onSet={(y) => set({ y })} />
        </label>
      </div>
    </Stack>
  );
}

/** Absolutní výška v metrech („+3,480“). */
const level = (z: number) =>
  `${z < 0 ? '−' : z > 0 ? '+' : '±'}${(Math.abs(z) / 1000).toFixed(3).replace('.', ',')}`;

export function GeomSection({ s, b, update }: { s: Session; b: Beam; update: Update }) {
  const e = s.model.storeys[b.storeyId]?.elevation ?? 0;
  return (
    <>
      <Sub>Výška osy nad podlažím</Sub>
      <Row label="Začátek A" k="z1" v="side">
        <NumField
          testid="beam-start-z"
          value={b.start.z}
          onSet={(z) => update({ start: { ...b.start, z } })}
        />
      </Row>
      <Row label="Konec B" k="z2" v="side">
        <NumField testid="beam-end-z" value={b.end.z} onSet={(z) => update({ end: { ...b.end, z } })} />
      </Row>
      <Value label="Délka osy" k="len" v="side" testid="beam-length">
        {mm(beamLength(b))} mm
      </Value>
      <Value label="Sklon" k="slope" v="side" testid="beam-slope">
        {beamSlope(b).toFixed(1).replace('.', ',')}°
      </Value>
      <Value label="Výšky konců (abs.)" testid="beam-levels">
        {level(b.start.z + e)} / {level(b.end.z + e)}
      </Value>
      <Sub>Poloha v půdorysu</Sub>
      <div class="fp-two">
        <PlanPoint label="Začátek A" id="start" k="pa" at={b.start} update={update} />
        <PlanPoint label="Konec B" id="end" k="pb" at={b.end} update={update} />
      </div>
    </>
  );
}

export function AxisSection(p: { beams: Beam[]; sec: SectionInput; update: Update }) {
  const { beams, sec, update } = p;
  const [v, h] = [common(beams.map((b) => b.vAlign)), common(beams.map((b) => b.hAlign))];
  const mixed = v === null || h === null;
  return (
    <>
      <div class="bmp-osa" data-k="v hh" data-v="sec">
        <AxisPick sec={sec} mixed={mixed} onPick={(vAlign, hAlign) => update({ vAlign, hAlign })} />
        <div class="fp-legend">
          <span>Osa trámu v průřezu</span>
          <b data-testid="beam-axis-value">{mixed ? MIXED : `${V_TEXT[v]} · ${H_TEXT[h]}`}</b>
          <span>klik na jeden z 9 bodů</span>
        </div>
      </div>
      <Row label="Natočení" k="rot" v="sec">
        <NumField
          testid="beam-rotation"
          unit="°"
          value={common(beams.map((b) => b.rotation))}
          onSet={(rotation) => update({ rotation })}
        />
      </Row>
    </>
  );
}

/** Souhrny sbalených sekcí. */
export const axisSummary = (beams: readonly Beam[]): string => {
  const [v, h, r] = [
    common(beams.map((b) => b.vAlign)),
    common(beams.map((b) => b.hAlign)),
    common(beams.map((b) => b.rotation)),
  ];
  return v === null || h === null || r === null ? 'různé' : `${V_TEXT[v]} · ${H_TEXT[h]} · ${dec1(r)}°`;
};
export const geomSummary = (b: Beam): string => `${mm(beamLength(b))} mm · sklon ${dec1(beamSlope(b))}°`;
