// Nástroj Trám bez výběru (S4a; Archicad Beam / Revit Structural Framing): výchozí nastavení nových trámů –
// role (krokev, vaznice, sloupek…), typ (průřez; „podle role“ = výchozí průřez role), výška začátku a konce
// nad podlažím pro kreslení v půdorysu, natočení, zarovnání osy a stav (zaměřený krov = Stávající).
// K3: nahoře schéma krovu – klik na prvek přepne roli (a metodu podle role).
import { DEFAULT_V_ALIGN, type BeamHAlign, type BeamRole, type BeamVAlign } from '@bim-light/core';
import { beamDefaults, beamTypeOfDefaults, V_ALIGN_SHORT } from '../../session/beam-defaults.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { H_OPTIONS, ROLE_OPTIONS, Select, typeOptions, V_OPTIONS } from './beam-fields.tsx';
import { NewStatusField } from './NewStatus.tsx';
import { BeamPlaceSection } from './BeamPlaceInfo.tsx';
import { Section } from './Section.tsx';
import { BeamSchema } from '../beam-schema/BeamSchema.tsx';
import { beamPlaceDefaults } from '../../session/beam-place-defaults.ts';

export function NewBeamInfo({ s }: { s: Session }) {
  const d = beamDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <Section
        title="Trám"
        info="Krokve, vaznice, sloupky, kleštiny, pásky… Role určuje třídu IFC; typ = průřez a materiál."
      >
        <BeamSchema
          active={d.role}
          onPick={(r) => {
            d.role = r;
            d.vAlign = null;
            beamPlaceDefaults(s).method = null;
            s.setTool('beam');
          }}
        />
        <Select
          label="Prvek krovu (role)"
          testid="new-beam-role"
          value={d.role}
          options={ROLE_OPTIONS}
          on={(v) => ((d.role = v as BeamRole), (d.vAlign = null), s.setTool('beam'))}
        />
        <Select
          label="Typ (průřez)"
          testid="new-beam-type"
          value={d.typeId}
          options={typeOptions(s.model, d.role)}
          on={(v) => set(() => (d.typeId = v))}
        />
        <button data-testid="new-beam-types" onClick={() => openTypeEditor(s, beamTypeOfDefaults(s))}>
          Typy trámů…
        </button>
      </Section>
      <BeamPlaceSection s={s} />
      <Position s={s} />
      <Section title="Stav">
        <NewStatusField s={s} />
      </Section>
    </>
  );
}

/** Výšky konců (kreslení v půdorysu), natočení a zarovnání osy. */
function Position({ s }: { s: Session }) {
  const d = beamDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <Section
        title="Výška a poloha"
        info="V půdorysu se kreslí ve výškách níže (nad podlahou podlaží). V okně řezu se trám kreslí přímo ve skutečné výšce."
      >
        <label>
          Výška začátku nad podlažím (mm)
          <NumberInput testid="new-beam-start-z" value={d.startZ} onSet={(v) => set(() => (d.startZ = v))} />
        </label>
        <label>
          Výška konce nad podlažím (mm)
          <NumberInput testid="new-beam-end-z" value={d.endZ} onSet={(v) => set(() => (d.endZ = v))} />
        </label>
        <label>
          Natočení kolem osy (°)
          <NumberInput
            testid="new-beam-rotation"
            value={d.rotation}
            onSet={(v) => set(() => (d.rotation = v))}
          />
        </label>
        <Select
          label="Kreslená čára = (mezerník přepne)"
          testid="new-beam-valign"
          value={d.vAlign ?? ''}
          options={[['', `podle role (${V_ALIGN_SHORT[DEFAULT_V_ALIGN[d.role]]})`], ...V_OPTIONS]}
          on={(v) => set(() => (d.vAlign = (v || null) as BeamVAlign | null))}
        />
        <Select
          label="Zarovnání vodorovně"
          testid="new-beam-halign"
          value={d.hAlign}
          options={H_OPTIONS}
          on={(v) => set(() => (d.hAlign = v as BeamHAlign))}
        />
      </Section>
    </>
  );
}
