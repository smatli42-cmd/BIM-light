// Typ schodiště v info boxu (Ardit záložka Typ, katalog-schodiste 9a): název, počet instancí, Duplikovat,
// Vybrat instance, Smazat typ, Správce typů; Konstrukce, Zobrazení v půdorysu, Ramena a stupně, sada pravidel.
// Každá změna = příkaz stairType.update (Undo); všechna schodiště typu se přepočítají.
import {
  STAIR_STRUCTURE_NAMES,
  STAIR_STRUCTURES,
  STAIR_TYPE_LIBRARY,
  stairTypeUsage,
  type StairType,
} from '@bim-light/core';
import { StairAssemblySections } from './StairAssemblySection.tsx';
import { StairPartsSections } from './StairPartsFields.tsx';
import type { Session } from '../../session/session.ts';
import { selectIds } from '../../session/groups.ts';
import { Section } from '../infobox/Section.tsx';
import { MaterialField } from '../materials/MaterialPicker.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { Num, OptNum, Pick } from './StairFields.tsx';
import { WithPicture } from '../type-editor/OptionPicture.tsx';

const STRUCTURES = STAIR_STRUCTURES.map((k) => [k, STAIR_STRUCTURE_NAMES[k]] as const);
const LIBRARY = STAIR_TYPE_LIBRARY.map((x) => [x.key, STAIR_STRUCTURE_NAMES[x.structure]] as const);
const SHOW = [
  ['both', 'obě části (zlom v rovině řezu)'],
  ['below', 'jen část pod rovinou řezu'],
  ['above', 'jen část nad rovinou řezu'],
  ['all', 'celé plně (bez řezu)'],
] as const;
const CUT_LINE = [
  ['default', 'podle stylu (ČSN: se zalomením)'],
  ['double', 'dvojitá'],
  ['single', 'jednoduchá'],
  ['none', 'bez čáry řezu'],
] as const;

/** Výběr typu, Duplikovat, Vybrat instance, Smazat typ, Správce typů. */
export function StairTypeHeader(props: { s: Session; t: StairType | undefined; pick: (id: string) => void }) {
  const { s, t } = props;
  const types = Object.values(s.model.stairTypes);
  if (!t) return <p class="muted">Typy schodišť (čtyři konstrukce) se vytvoří s prvním schodištěm.</p>;
  const n = stairTypeUsage(s.model, t.id);
  const instances = () => {
    selectIds(
      s,
      Object.values(s.model.stairs)
        .filter((x) => x.typeId === t.id)
        .map((x) => x.id),
    );
    s.changed();
  };
  return (
    <>
      <Pick
        label="Typ"
        testid="stair-type"
        value={t.id}
        items={types.map((x) => [x.id, `${x.mark} ${x.name}`] as const)}
        on={props.pick}
      />
      <p class="muted">IfcStairType · instance v modelu: {n}</p>
      <div class="row-buttons">
        <button
          data-testid="stair-type-duplicate"
          onClick={() => s.run('stairType.duplicate', { typeId: t.id })}
        >
          Duplikovat
        </button>
        <button onClick={instances}>Vybrat instance</button>
        <button disabled={n > 0} onClick={() => s.run('stairType.delete', { typeId: t.id })}>
          Smazat typ
        </button>
        <button data-testid="stair-type-manager" onClick={() => openTypeEditor(s, t.id)}>
          Správce typů…
        </button>
      </div>
      <Pick
        label="+ Nový typ z knihovny"
        testid="stair-type-new-lib"
        value=""
        items={[['', 'vyber konstrukci…'] as const, ...LIBRARY]}
        on={(from) => {
          const r = from ? s.run('stairType.create', { from }) : null;
          const id = r?.ok ? r.created?.[0] : undefined;
          if (id) props.pick(id);
        }}
      />
    </>
  );
}

/** Sekce typu: Konstrukce, Zobrazení v půdorysu, Ramena a stupně, Kontrola (sada pravidel). */
export function StairTypeSections({ s, t }: { s: Session; t: StairType | undefined }) {
  if (!t) return null;
  const up = (p: Record<string, unknown>) => s.run('stairType.update', { typeId: t.id, ...p });
  const plan = (k: string, v: unknown) => up({ plan: { [k]: v } });
  const rules = Object.values(s.model.stairRules).map(
    (r) => [r.id, r.verified ? r.name : `${r.name} (k ověření)`] as const,
  );
  return (
    <>
      <Section title="Konstrukce" testid="stair-structure">
        <WithPicture first={t.assembly ? 'rulesId' : 'structure'}>
          {!t.assembly && (
            <Pick
              label="Nosná konstrukce"
              testid="stair-structure-kind"
              pic="structure"
              value={t.structure}
              items={STRUCTURES}
              on={(v) => up({ structure: v })}
            />
          )}
          <Pick
            label="Sada pravidel"
            testid="stair-rules"
            pic="rulesId"
            value={t.rulesId}
            items={rules}
            on={(v) => up({ rulesId: v })}
          />
        </WithPicture>
      </Section>
      <StairAssemblySections s={s} t={t} />
      {!t.assembly && <StairPartsSections s={s} t={t} />}
      <Section
        title="Zobrazení v půdorysu"
        testid="stair-plan"
        info="ČSN 01 3420: část pod rovinou řezu plně, nad ní čárkovaně, šikmá čára řezu, výstupní čára s kroužkem a šipkou."
      >
        <WithPicture first="plan.show">
          <Pick
            label="Zobrazit"
            testid="stair-plan-show"
            pic="plan.show"
            value={t.plan.show}
            items={SHOW}
            on={(v) => plan('show', v)}
          />
          <OptNum
            label="Rovina řezu nad nástupem"
            testid="stair-plan-cut"
            pic="plan.cutAbove"
            value={t.plan.cutAbove}
            placeholder="jako pohled"
            on={(v) => plan('cutAbove', v)}
          />
          <Pick
            label="Čára řezu"
            testid="stair-plan-line"
            pic="plan.cutLine"
            value={t.plan.cutLine}
            items={CUT_LINE}
            on={(v) => plan('cutLine', v)}
          />
          <Num
            label="Úhel čáry řezu (°)"
            testid="stair-plan-angle"
            pic="plan.cutAngle"
            value={t.plan.cutAngle}
            on={(v) => plan('cutAngle', v)}
          />
          <label data-pic="plan.walkline">
            Výstupní čára
            <input
              type="checkbox"
              data-testid="stair-plan-walkline"
              checked={t.plan.walkline}
              onChange={(e) => plan('walkline', e.currentTarget.checked)}
            />
          </label>
        </WithPicture>
      </Section>
      <Section title="Ramena a stupně (typ)" testid="stair-steps">
        <WithPicture first="riserMax">
          <Num
            label="Max. výška stupně"
            testid="stair-riser-max"
            pic="riserMax"
            value={t.riserMax}
            on={(v) => up({ riserMax: v })}
          />
          <Num
            label="Min. hloubka stupně"
            testid="stair-tread-min"
            pic="treadMin"
            value={t.treadMin}
            on={(v) => up({ treadMin: v })}
          />
          {!t.assembly && (
            <Num
              label="Tloušťka desky ramene"
              testid="stair-slab"
              pic="slabThickness"
              value={t.slabThickness}
              on={(v) => up({ slabThickness: v })}
            />
          )}
          <MaterialField
            s={s}
            title="Materiál"
            testid="stair-material"
            pic="materialId"
            value={t.materialId ?? ''}
            onPick={(v) => up({ materialId: v })}
          />
        </WithPicture>
      </Section>
    </>
  );
}
