// Panel nástroje Trám (maketa panelu trámů, varianta A, okna A4 a A7): náhled s čísly kliků, dvanáct dlaždic
// prvků, typ, metoda umístění, výška a poloha a stav nových prvků. Stav nástroje je v session/beam-*-defaults.
import {
  BEAM_H_ALIGNS,
  DEFAULT_V_ALIGN,
  type BeamHAlign,
  type BeamRole,
  type BeamVAlign,
  type Status,
} from '@bim-light/core';
import { beamDefaults, beamTypeOfDefaults } from '../../session/beam-defaults.ts';
import { beamMethod, beamPlaceDefaults } from '../../session/beam-place-defaults.ts';
import type { Session } from '../../session/session.ts';
import { mm } from '../field-picture/drawing.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { Fold, LinkBtn, Pick, Row, Seg, Stack, Sub } from '../field-picture/parts.tsx';
import { Preview } from '../field-picture/Preview.tsx';
import type { Drafts } from '../field-picture/FieldScope.tsx';
import { panelStore } from '../field-picture/panel-memory.ts';
import { typeOptions } from '../infobox/beam-fields.tsx';
import { STATUS_LABELS } from '../infobox/NewStatus.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { Head } from './Header.tsx';
import { newBeamLayers } from './layers.tsx';
import { MethodGrid } from './MethodGrid.tsx';
import { RoleGrid } from './RoleGrid.tsx';
import { H_TEXT, METHOD_TEXT, V_TEXT } from './texts.ts';

const memory = panelStore('tramy-novy', { open: ['place'], tab: 'axo' });

export function NewBeamPanel({ s, drafts }: { s: Session; drafts: Drafts }) {
  const d = beamDefaults(s);
  const place = beamPlaceDefaults(s);
  const method = beamMethod(s);
  const { open, tab } = memory.get();
  const fold = (id: string) => ({
    id,
    open: open.includes(id),
    onToggle: () => (memory.toggle(id), s.changed()),
  });
  return (
    <>
      <Head role={d.role} title="Nový trám">
        výchozí nastavení nových prvků
      </Head>
      <Preview
        layers={newBeamLayers({ m: s.model, typeId: beamTypeOfDefaults(s), d, place, method, drafts })}
        tab={tab}
        onTab={(t) => (memory.setTab(t), s.changed())}
      />
      <div class="fp-scroll">
        <div class="fp-plain">
          <RoleGrid testid="new-beam-role" value={d.role} onPick={(r) => pickRole(s, r)} />
          <NewType s={s} />
        </div>
        <Fold {...fold('place')} icon="select" title="Umístění" sum={placeSummary(s)}>
          <MethodGrid s={s} />
        </Fold>
        <Fold {...fold('pos')} icon="tpl-measure" title="Výška a poloha" sum={positionSummary(s)}>
          <NewPosition s={s} />
        </Fold>
        <Fold
          {...fold('state')}
          icon="status-tag"
          title="Stav nových prvků"
          sum={statusText(s.options.newStatus)}
        >
          <NewStatusRow s={s} />
        </Fold>
      </div>
    </>
  );
}

/** Jiný prvek = jeho výchozí čára a metoda; nástroj se vytvoří znovu (rozpracovaný klik se zruší). */
function pickRole(s: Session, r: BeamRole) {
  const d = beamDefaults(s);
  d.role = r;
  d.vAlign = null;
  beamPlaceDefaults(s).method = null;
  s.setTool('beam');
}

/** Typ s výchozím prvkem krovu nastaví i prvek (editor typů, sekce Výchozí prvek krovu). */
function pickType(s: Session, typeId: string) {
  const d = beamDefaults(s);
  d.typeId = typeId;
  const role = s.model.beamTypes[typeId]?.role;
  if (role && role !== d.role) pickRole(s, role);
  else s.changed();
}

function placeSummary(s: Session): string {
  const m = beamMethod(s);
  const { name, tile } = METHOD_TEXT[m];
  return beamPlaceDefaults(s).method === m ? name : `Podle prvku · ${tile.toLowerCase()}`;
}

function positionSummary(s: Session): string {
  const d = beamDefaults(s);
  const line = d.vAlign ? V_TEXT[d.vAlign] : 'podle prvku';
  return `${mm(d.startZ)} / ${mm(d.endZ)} mm · čára ${line}`;
}

const NewStatusRow = ({ s }: { s: Session }) => (
  <Row label="Stav" k="status">
    <Pick
      testid="new-status"
      value={s.options.newStatus}
      options={STATUS_LABELS}
      onPick={(v) => ((s.options.newStatus = v as Status), s.changed())}
    />
  </Row>
);

const statusText = (v: Status) => STATUS_LABELS.find(([k]) => k === v)?.[1] ?? '';

function NewType({ s }: { s: Session }) {
  const d = beamDefaults(s);
  return (
    <>
      <Stack label="Typ (průřez)" k="b h" v="sec">
        <Pick
          testid="new-beam-type"
          value={d.typeId}
          options={typeOptions(s.model, d.role)}
          onPick={(v) => pickType(s, v)}
        />
      </Stack>
      <LinkBtn
        testid="new-beam-types"
        icon="contents"
        onClick={() => openTypeEditor(s, beamTypeOfDefaults(s))}
      >
        Typy trámů…
      </LinkBtn>
    </>
  );
}

/** Výšky konců (kreslení v půdorysu), natočení a zarovnání osy. */
function NewPosition({ s }: { s: Session }) {
  const d = beamDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <Sub>Výška osy nad podlažím</Sub>
      <Row label="Začátek" k="z1" v="side">
        <NumField testid="new-beam-start-z" value={d.startZ} onSet={(v) => set(() => (d.startZ = v))} />
      </Row>
      <Row label="Konec" k="z2" v="side">
        <NumField testid="new-beam-end-z" value={d.endZ} onSet={(v) => set(() => (d.endZ = v))} />
      </Row>
      <Row label="Natočení" k="rot" v="sec">
        <NumField
          testid="new-beam-rotation"
          unit="°"
          value={d.rotation}
          onSet={(v) => set(() => (d.rotation = v))}
        />
      </Row>
      <NewAxis s={s} />
    </>
  );
}

/** Kreslená čára a zarovnání nového trámu. */
function NewAxis({ s }: { s: Session }) {
  const d = beamDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <Stack
        k="v"
        v="sec"
        label={
          <span title={`Podle prvku = ${V_TEXT[DEFAULT_V_ALIGN[d.role]]}`}>
            Kreslená čára (mezerník přepne)
          </span>
        }
      >
        <Seg
          label="Kreslená čára"
          testid="new-beam-valign"
          value={d.vAlign ?? ''}
          options={[
            ['', 'podle prvku'],
            ['top', 'horní'],
            ['center', 'střed'],
            ['bottom', 'spodní'],
          ]}
          onPick={(v) => set(() => (d.vAlign = (v || null) as BeamVAlign | null))}
        />
      </Stack>
      <Stack k="hh" v="sec" label="Zarovnání vodorovně">
        <Seg
          label="Zarovnání vodorovně"
          testid="new-beam-halign"
          value={d.hAlign}
          options={BEAM_H_ALIGNS.map((h) => [h, H_TEXT[h]])}
          onPick={(v) => set(() => (d.hAlign = v as BeamHAlign))}
        />
      </Stack>
    </>
  );
}
