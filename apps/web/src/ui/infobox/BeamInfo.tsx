// Info box vybraných trámů (S4a) u smíšeného výběru a celé skupiny; samotné trámy mají panel s obrázky (beam-panel/): role, typ, body osy (jen u jednoho trámu: x, y a výška nad podlažím),
// délka a sklon jen ke čtení, natočení, zarovnání osy, stav, vazba na generátor (zámek ruční úpravy,
// základ 16), parametry pásku / kleštiny (BeamMemberInfo), kopie v rozteči (vazby krovu) a smazání. Vše přes příkazy beam.* (stejně jako AI).
import {
  beamLength,
  beamPosition,
  beamSlope,
  findBeam,
  type Beam,
  type BeamPoint,
  type Status,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { BeamArraySection } from './BeamArray.tsx';
import { BeamEndsSection } from './BeamEnds.tsx';
import { BeamMemberSection } from './BeamMemberInfo.tsx';
import { BeamStoreyWarn } from './BeamStoreyWarn.tsx';
import { H_OPTIONS, mm, ROLE_OPTIONS, Row, Select, typeOptions, V_OPTIONS } from './beam-fields.tsx';
import { STATUS_LABELS } from './NewStatus.tsx';
import { Section } from './Section.tsx';
import { openFrameDialog } from '../../session/frame-dialog.ts';
import { TrussMove } from '../roof-frame/TrussMove.tsx';

type Update = (p: Record<string, unknown>) => void;
const same = <T,>(xs: readonly T[]): T | '' => (xs.every((x) => x === xs[0]) ? (xs[0] ?? '') : '');

function Point({
  label,
  id,
  p,
  on,
}: {
  label: string;
  id: string;
  p: BeamPoint;
  on: (q: BeamPoint) => void;
}) {
  return (
    <fieldset class="ib-point">
      <legend>{label}</legend>
      <label>
        X
        <NumberInput testid={`beam-${id}-x`} value={Math.round(p.x)} onSet={(x) => on({ ...p, x })} />
      </label>
      <label>
        Y
        <NumberInput testid={`beam-${id}-y`} value={Math.round(p.y)} onSet={(y) => on({ ...p, y })} />
      </label>
      <label>
        Výška nad podlažím
        <NumberInput testid={`beam-${id}-z`} value={Math.round(p.z)} onSet={(z) => on({ ...p, z })} />
      </label>
    </fieldset>
  );
}

function Geometry({ s, b, update }: { s: Session; b: Beam; update: Update }) {
  const e = s.model.storeys[b.storeyId]?.elevation ?? 0;
  return (
    <Section title="Osa" info="Body osy: x, y v půdorysu, výška nad podlahou podlaží (základ 12).">
      <Point label="Začátek" id="start" p={b.start} on={(start) => update({ start })} />
      <Point label="Konec" id="end" p={b.end} on={(end) => update({ end })} />
      <Row label="Délka" value={`${mm(beamLength(b))} mm`} testid="beam-length" />
      <Row label="Sklon" value={`${beamSlope(b).toFixed(1).replace('.', ',')}°`} testid="beam-slope" />
      <Row label="Výšky konců (abs.)" value={`${mm(b.start.z + e)} / ${mm(b.end.z + e)}`} />
    </Section>
  );
}

/** Vazba na generátor krovu (základ 16): stav, Vrátit generátoru u zamčeného, nastavení krovu. */
function Generator({ s, b }: { s: Session; b: Beam }) {
  if (!b.generator) return null;
  const roofId = s.model.roofFrames[b.generator.generatorId]?.roofId;
  return (
    <>
      <Row
        label="Generátor krovu"
        testid="beam-generator"
        value={b.generator.locked ? 'ručně upraveno (zamčeno)' : 'vygenerováno'}
      />
      <TrussMove s={s} b={b} />
      {b.generator.locked && (
        <button
          data-testid="beam-restore"
          onClick={() => s.run('beam.restoreGenerator', { beamIds: [b.id] })}
        >
          Vrátit generátoru
        </button>
      )}
      {roofId && (
        <button data-testid="beam-frame-settings" onClick={() => openFrameDialog(s, roofId)}>
          Nastavení krovu…
        </button>
      )}
    </>
  );
}

/** Role, typ a natočení vybraných trámů. */
function Props({ s, beams, update }: { s: Session; beams: Beam[]; update: Update }) {
  const rotation = same(beams.map((b) => b.rotation));
  return (
    <>
      <Select
        label="Prvek krovu (role)"
        testid="beam-role"
        value={same(beams.map((b) => b.role))}
        options={same(beams.map((b) => b.role)) ? ROLE_OPTIONS : [['', '— různé —'], ...ROLE_OPTIONS]}
        on={(role) => role && update({ role })}
      />
      <Select
        label="Typ (průřez)"
        testid="beam-type"
        value={same(beams.map((b) => b.typeId))}
        options={typeOptions(s.model)}
        on={(typeId) => typeId && update({ typeId })}
      />
      {beams.length === 1 && beams[0] && (
        <Row
          label="Pozice (Kusovník krovu)"
          testid="beam-position"
          value={String(beamPosition(s.model, beams[0].id))}
        />
      )}
      <button data-testid="beam-types" onClick={() => openTypeEditor(s, beams[0]?.typeId)}>
        Upravit v editoru typů…
      </button>
      <label>
        Natočení kolem osy (°)
        <NumberInput
          testid="beam-rotation"
          value={rotation === '' ? 0 : rotation}
          onSet={(v) => update({ rotation: v })}
        />
      </label>
    </>
  );
}

export function SelectedBeamsInfo({ s }: { s: Session }) {
  const beams = s.selection.beams.map((id) => findBeam(s.model, id)).filter((b): b is Beam => !!b);
  if (!beams.length) return null;
  const ids = beams.map((b) => b.id);
  const update: Update = (p) => s.run('beam.update', { beamIds: ids, ...p });
  const one = beams.length === 1 ? beams[0] : undefined;
  return (
    <>
      <Section title={beams.length > 1 ? `Trámy (${beams.length})` : 'Trám'} testid="beam-info">
        <Props s={s} beams={beams} update={update} />
        <Select
          label="Zarovnání svisle"
          testid="beam-valign"
          value={same(beams.map((b) => b.vAlign))}
          options={V_OPTIONS}
          on={(vAlign) => update({ vAlign })}
        />
        <Select
          label="Zarovnání vodorovně"
          testid="beam-halign"
          value={same(beams.map((b) => b.hAlign))}
          options={H_OPTIONS}
          on={(hAlign) => update({ hAlign })}
        />
        <Select
          label="Stav"
          testid="beam-status"
          value={same(beams.map((b) => b.status))}
          options={STATUS_LABELS as [Status, string][]}
          on={(status) => status && update({ status })}
        />
        {one && <Generator s={s} b={one} />}
      </Section>
      <BeamMemberSection s={s} beams={beams} />
      {one && <Geometry s={s} b={one} update={update} />}
      {one && <BeamEndsSection s={s} b={one} />}
      <BeamStoreyWarn s={s} beams={beams} />
      <BeamArraySection s={s} />
      <section>
        <button data-testid="beam-delete" onClick={() => s.run('selection.delete', { beamIds: ids })}>
          Smazat <kbd>Del</kbd>
        </button>
      </section>
    </>
  );
}
